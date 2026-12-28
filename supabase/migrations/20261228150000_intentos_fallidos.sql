-- Parte C: cuántos intentos de entrar fallan, y un correo si son muchos (RNF-53). Ver D-173.
-- Todo son conteos: no se guarda quién fue, ni el correo que escribió, ni su conexión.

create table public.intentos_fallidos (
  hora timestamptz not null,
  tipo text not null check (tipo in ('contrasena', 'codigo', 'segundo_factor')),
  cuantos integer not null default 1,
  avisado_en timestamptz,
  primary key (tipo, hora)
);
comment on table public.intentos_fallidos is
  'Parte C. Intentos de entrar que fallaron, por hora. Se borran a los 30 días.';
alter table public.intentos_fallidos enable row level security;
revoke all on public.intentos_fallidos from public, anon, authenticated, service_role;

-- La llama el Worker con la llave de servicio: quien está entrando todavía no tiene sesión.
create function public.anotar_intento_fallido(p_tipo text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.intentos_fallidos where hora < now() - interval '30 days';
  insert into public.intentos_fallidos as i (tipo, hora) values (p_tipo, date_trunc('hour', now()))
  on conflict (tipo, hora) do update set cuantos = i.cuantos + 1;
$$;

create function privado.intentos_fallidos_recientes()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object('tipo', t.tipo, 'dia', n.dia, 'semana', n.semana) order by t.orden)
    from (values ('contrasena', 1), ('codigo', 2), ('segundo_factor', 3)) t(tipo, orden)
    cross join lateral (
      select coalesce(sum(i.cuantos) filter (where i.hora > now() - interval '1 day'), 0) as dia,
             coalesce(sum(i.cuantos), 0) as semana
        from public.intentos_fallidos i
       where i.tipo = t.tipo and i.hora > now() - interval '7 days') n
$$;

create function privado.correo_a_administradores(p_tipo text, p_datos jsonb)
returns void
language sql
set search_path = ''
as $$
  select privado.encolar_correo(p_tipo, u.id, null, p_datos)
    from auth.users u
    join public.perfiles p on p.id = u.id
   where u.raw_app_meta_data ->> 'rol' = 'admin'
     and (u.banned_until is null or u.banned_until < now())
     and privado.frecuencia_de_avisos(u.id, 'administracion') <> 'nunca'
$$;

-- Topes por hora en `config`: seguridad.intentos_por_hora (100) y seguridad.segundo_factor_por_hora (10).
-- El segundo es más bajo: quien llega ahí ya puso bien la contraseña de un administrador.
-- Ve las últimas 24 horas, porque de noche no se manda. Del mismo tipo, un correo cada 24 horas.
create function privado.avisar_intentos_fallidos()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  intentos jsonb;
begin
  with nuevos as (
    update public.intentos_fallidos i set avisado_en = now()
     where i.hora > now() - interval '1 day'
       and i.cuantos >= case i.tipo
             when 'segundo_factor' then privado.ajuste_numero('seguridad.segundo_factor_por_hora', 10)
             else privado.ajuste_numero('seguridad.intentos_por_hora', 100) end
       and not exists (select 1 from public.intentos_fallidos y
                        where y.tipo = i.tipo and y.avisado_en > now() - interval '1 day')
    returning i.tipo, i.cuantos
  )
  select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'cuantos', x.cuantos) order by x.tipo) into intentos
    from (select tipo, max(cuantos) as cuantos from nuevos group by tipo) x;

  if intentos is null then return 0; end if;
  perform privado.correo_a_administradores('falla_servidor', jsonb_build_object('intentos', intentos));
  return jsonb_array_length(intentos);
end;
$$;

-- Igual que antes, y al final los intentos de entrar.
create or replace function public.avisar_fallas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallas jsonb;
  cuantas integer;
begin
  -- Marcar y leer en la misma instrucción: dos tareas a la vez no avisan dos veces.
  with nuevas as (
    update public.errores_app e set avisado_en = now()
     where e.origen = 'servidor' and (e.cuantos >= 3 or e.ruta like 'tarea %')
       and e.ultima_vez > now() - interval '1 day'
       and (e.avisado_en is null or e.avisado_en < now() - interval '7 days')
    returning e.huella, e.ruta, e.texto, e.cuantos
  )
  select count(*), (select jsonb_agg(jsonb_build_object('donde', x.ruta, 'texto', x.texto, 'cuantos', x.cuantos)
                                     order by x.cuantos desc, x.huella)
                      from (select * from nuevas order by cuantos desc, huella limit 20) x)
    into cuantas, fallas
    from nuevas;

  if cuantas > 0 then
    perform privado.correo_a_administradores('falla_servidor', jsonb_build_object('fallas', fallas, 'total', cuantas));
  end if;
  return cuantas + privado.avisar_intentos_fallidos();
end;
$$;

-- Igual que antes, más `intentos`.
create or replace function public.salud_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'velocidad', (
      select jsonb_agg(jsonb_build_object('que', q.que, 'p75', p.p75, 'cuantas', p.cuantas) order by q.orden)
        from (values ('LCP', 1), ('INP', 2), ('CLS', 3)) q(que, orden)
        cross join lateral privado.p75_de_medidas(q.que) p),
    -- Con menos de 10 visitas, una sola persona con mala señal la haría ver lenta.
    'lentas', (
      select coalesce(jsonb_agg(jsonb_build_object('ruta', l.ruta, 'p75', l.p75, 'cuantas', l.cuantas)
                                order by l.p75 desc, l.ruta), '[]')
        from (select r.ruta, p.p75, p.cuantas
                from (select distinct m.ruta from public.medidas_web m where m.que = 'LCP') r
                cross join lateral privado.p75_de_medidas('LCP', r.ruta) p
               where p.p75 > 2500 and p.cuantas >= 10
               order by p.p75 desc, r.ruta limit 10) l),
    'errores', privado.errores_de('navegador'),
    'errores_servidor', privado.errores_de('servidor'),
    'intentos', privado.intentos_fallidos_recientes(),
    'correos', jsonb_build_object(
      -- Salen cada minuto: 15 minutos de espera quieren decir que algo se detuvo.
      'atrasados', (select count(*) from public.correo_outbox c
                     where c.estado in ('pendiente', 'enviando') and c.enviar_desde < now() - interval '15 minutes'),
      'fallidos', (
        select coalesce(jsonb_agg(jsonb_build_object('motivo', f.motivo, 'cuantos', f.cuantos)
                                  order by f.cuantos desc, f.motivo), '[]')
          from (select coalesce(c.ultimo_error, 'sin_respuesta') as motivo, count(*) as cuantos
                  from public.correo_outbox c
                 where c.estado = 'fallido' and c.terminado_en > now() - interval '7 days' group by 1) f),
      'bloqueados', (select count(*) from public.correos_bloqueados))
  );
end;
$$;

revoke all on function public.anotar_intento_fallido(text), privado.intentos_fallidos_recientes(),
  privado.correo_a_administradores(text, jsonb), privado.avisar_intentos_fallidos()
  from public, anon, authenticated, service_role;
grant execute on function public.anotar_intento_fallido(text) to service_role;
