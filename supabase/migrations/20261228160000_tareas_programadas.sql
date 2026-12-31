-- Parte C: saber si una tarea programada dejó de correr (RNF-20, RNF-53). Ver D-174.
-- Cuando una tarea falla ya se avisa (D-151). Si no corre, no hay error que avisar.

create table public.tareas_programadas (
  -- El mismo nombre que en apps/web/workers/tareas.ts.
  nombre text primary key,
  -- Cuánto puede pasar sin que termine bien: su horario, más un margen.
  tolerancia interval not null,
  -- Empieza en la hora de la migración: una tarea que nunca ha corrido también se atrasa.
  ultima_vez timestamptz not null default now(),
  avisado_en timestamptz
);
comment on table public.tareas_programadas is 'Parte C. Cuándo terminó bien cada tarea programada por última vez.';
alter table public.tareas_programadas enable row level security;
revoke all on public.tareas_programadas from public, anon, authenticated, service_role;

insert into public.tareas_programadas (nombre, tolerancia) values
  ('correos', '15 minutes'),
  ('vacantes', '25 hours'),
  ('limpieza', '25 hours'),
  ('lista 69-B', '8 days'),
  -- De 20:00 a 8:00 no corre.
  ('administradores', '13 hours');

create function public.anotar_tarea(p_nombre text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tareas_programadas set ultima_vez = now(), avisado_en = null where nombre = p_nombre;
  if not found then
    raise exception 'tarea_sin_registrar' using errcode = 'P0002';
  end if;
end;
$$;

create function privado.tareas_y_atrasos()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object('nombre', t.nombre, 'ultima_vez', t.ultima_vez,
                                      'atrasada', t.ultima_vez < now() - t.tolerancia) order by t.nombre)
    from public.tareas_programadas t
$$;

-- Para /api/salud/completa, que vigila un servicio de fuera. Solo los correos: salen cada minuto, así que
-- si se detienen todas las tareas, es la primera que se nota. Los correos tampoco podrían avisar de eso.
create function public.correos_corriendo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select t.ultima_vez >= now() - t.tolerancia from public.tareas_programadas t where t.nombre = 'correos'
$$;

-- Una vez por atraso; si sigue a los 7 días, se recuerda.
create function privado.avisar_tareas_atrasadas()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  detenidas jsonb;
begin
  with nuevas as (
    update public.tareas_programadas t set avisado_en = now()
     where t.ultima_vez < now() - t.tolerancia
       and (t.avisado_en is null or t.avisado_en < now() - interval '7 days')
    returning t.nombre
  )
  select jsonb_agg(n.nombre order by n.nombre) into detenidas from nuevas n;

  if detenidas is null then return 0; end if;
  perform privado.correo_a_administradores('falla_servidor', jsonb_build_object('detenidas', detenidas));
  return jsonb_array_length(detenidas);
end;
$$;

-- Igual que antes, y al final las tareas detenidas.
CREATE OR REPLACE FUNCTION public.avisar_fallas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  return cuantas + privado.avisar_intentos_fallidos() + privado.avisar_tareas_atrasadas();
end;
$function$;

-- Igual que antes, más `tareas`.
CREATE OR REPLACE FUNCTION public.salud_admin()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'tareas', privado.tareas_y_atrasos(),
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
$function$;

revoke all on function public.anotar_tarea(text), public.correos_corriendo(), privado.tareas_y_atrasos(),
  privado.avisar_tareas_atrasadas() from public, anon, authenticated, service_role;
grant execute on function public.anotar_tarea(text), public.correos_corriendo() to service_role;
