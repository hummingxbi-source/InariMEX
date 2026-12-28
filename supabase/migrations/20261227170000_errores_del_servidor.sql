-- Parte C: los errores del servidor, junto a los del navegador (RNF-53). Ver D-150.

-- Cada origen tiene su propio tope: los del navegador los puede inventar cualquiera, y no deben dejar
-- sin lugar a los del servidor.
alter table public.errores_app
  add column origen text not null default 'navegador' check (origen in ('navegador', 'servidor'));
comment on table public.errores_app is
  'Parte C. Errores en el navegador de las personas y en el servidor. Se borran a los 30 días de no verse.';

create or replace function public.anotar_medicion(p_ruta text, p_medidas jsonb, p_texto text default null, p_donde text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoy constant date := (now() at time zone 'America/Mexico_City')::date;
  v_ruta text := p_ruta;
  v_huella constant text := encode(sha256(convert_to(p_ruta || E'\n' || p_texto, 'UTF8')), 'hex');
begin
  delete from public.medidas_web where dia < hoy - 27;
  delete from public.errores_app where ultima_vez < now() - interval '30 days';

  if not exists (select 1 from public.medidas_web where dia = hoy and ruta = p_ruta)
     and (select count(distinct ruta) from public.medidas_web where dia = hoy) >= 200 then
    v_ruta := 'otras';
  end if;
  insert into public.medidas_web as m (dia, que, ruta, tramo)
  select hoy, x.que, v_ruta,
         least(greatest(ceil(x.valor / case x.que when 'LCP' then 100 when 'INP' then 20 else 0.01 end), 1), 100)
    from (select distinct on (que) que, valor
            from jsonb_to_recordset(p_medidas) as r(que text, valor numeric) order by que) x
  on conflict (dia, que, ruta, tramo) do update set cuantas = m.cuantas + 1;

  if p_texto is null then return; end if;
  update public.errores_app
     set cuantos = cuantos + 1, ultima_vez = now(), donde = coalesce(p_donde, donde)
   where huella = v_huella;
  if not found and (select count(*) from public.errores_app where origen = 'navegador') < 300 then
    insert into public.errores_app as e (huella, ruta, texto, donde)
    values (v_huella, p_ruta, p_texto, p_donde)
    on conflict (huella) do update set cuantos = e.cuantos + 1, ultima_vez = now();
  end if;
end;
$$;

-- La llama el Worker con la llave de servicio. La huella lleva el origen: el mismo texto en la misma
-- pantalla, pero en el navegador, es otro error.
create function public.anotar_error_servidor(p_ruta text, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_huella constant text := encode(sha256(convert_to(E'servidor\n' || p_ruta || E'\n' || p_texto, 'UTF8')), 'hex');
begin
  delete from public.errores_app where ultima_vez < now() - interval '30 days';
  update public.errores_app set cuantos = cuantos + 1, ultima_vez = now() where huella = v_huella;
  if not found and (select count(*) from public.errores_app where origen = 'servidor') < 300 then
    insert into public.errores_app as e (huella, origen, ruta, texto)
    values (v_huella, 'servidor', p_ruta, p_texto)
    on conflict (huella) do update set cuantos = e.cuantos + 1, ultima_vez = now();
  end if;
end;
$$;

create function privado.errores_de(p_origen text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('ruta', e.ruta, 'texto', e.texto, 'donde', e.donde,
                                               'cuantos', e.cuantos, 'ultima_vez', e.ultima_vez)
                            order by e.ultima_vez desc, e.huella), '[]')
    from (select * from public.errores_app where origen = p_origen order by ultima_vez desc, huella limit 30) e
$$;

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

revoke all on function public.anotar_error_servidor(text, text), privado.errores_de(text)
  from public, anon, authenticated, service_role;
grant execute on function public.anotar_error_servidor(text, text) to service_role;
