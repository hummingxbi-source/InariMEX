-- Parte C · Resumen diario de vacantes para cada candidato (NT-07, RN-09, D-159).

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado', 'acceso_nuevo', 'entrevista', 'falla_servidor', 'headhunting',
  'invitacion_vacante', 'vacantes_para_ti'
));

create or replace function privado.categoria_de_correo(p_tipo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_tipo
    when 'postulacion_movida' then 'postulaciones'
    when 'postulantes_nuevos' then 'postulantes'
    when 'mensaje_nuevo' then 'postulaciones'
    when 'invitacion_vacante' then 'vacantes'
    when 'vacantes_para_ti' then 'vacantes'
    when 'pendientes_admin' then 'administracion'
    when 'falla_servidor' then 'administracion'
  end
$$;

-- Hasta dónde se le revisaron las vacantes a cada quien.
create table public.resumen_vacantes (
  perfil_id uuid primary key references public.perfiles (id) on delete cascade,
  revisado_en timestamptz not null
);
comment on table public.resumen_vacantes is 'Parte C. Hasta cuándo se le avisó de vacantes nuevas a cada candidato (NT-07). Solo la usa la tarea.';
alter table public.resumen_vacantes enable row level security;
revoke all on public.resumen_vacantes from public, anon, authenticated, service_role;

/**
 * Deja un correo para las 8:00 a cada candidato con vacantes nuevas que le quedan. Trabaja unos
 * segundos y regresa a cuántos revisó: se llama otra vez hasta que diga 0. Repetirla el mismo día no
 * manda nada de más.
 */
create function public.resumir_vacantes(p_ahora timestamptz default now(), p_lote integer default 100)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoy timestamptz := date_trunc('day', p_ahora at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  -- Si la tarea no corrió unos días, no se junta más de una semana.
  tope timestamptz := p_ahora - interval '7 days';
  minimo numeric := privado.ajuste_numero('vacantes.minimo_para_avisar', 40);
  empezo timestamptz := clock_timestamp();
  revisados integer := 0;
  lote uuid[];
begin
  perform pg_advisory_xact_lock(hashtextextended('resumir_vacantes', 0));
  loop
    -- Solo de los sectores donde hay algo nuevo, y a quien no lo apagó.
    select array_agg(x.perfil_id) into lote
      from (
        select c.perfil_id
          from public.candidatos c
          join public.perfiles p on p.id = c.perfil_id and p.estado = 'activo'
          join auth.users u on u.id = c.perfil_id and u.email_confirmed_at is not null
          left join public.resumen_vacantes r on r.perfil_id = c.perfil_id
         where coalesce(r.revisado_en < hoy, true)
           and c.sector in (select v.sector from privado.vacantes_sin_cuenta() v
                             where v.publicada_en > tope and v.publicada_en <= p_ahora)
           and not exists (select 1 from public.preferencias_aviso a
                            where a.perfil_id = c.perfil_id and a.categoria = 'vacantes' and a.frecuencia = 'nunca')
         order by c.perfil_id
         limit least(greatest(p_lote, 1), 1000)
      ) x;
    exit when lote is null;

    with nuevas as (
      select c.perfil_id, v.id, v.titulo, v.municipio, v.sueldo_min, v.sueldo_max, v.publicada_en, o.nombre_comercial,
             privado.calcular_coincidencia(c.perfil_id, v.id) as coincidencia
        from public.candidatos c
        left join public.resumen_vacantes r on r.perfil_id = c.perfil_id
        join privado.vacantes_sin_cuenta() v
          on v.sector = c.sector
         and v.publicada_en > greatest(coalesce(r.revisado_en, p_ahora - interval '1 day'), tope)
         and v.publicada_en <= p_ahora
        join public.organizaciones o on o.id = v.organizacion_id
       where c.perfil_id = any (lote)
         and not exists (select 1 from public.postulaciones po
                          where po.candidato_id = c.perfil_id and po.vacante_id = v.id)
         and not exists (select 1 from public.invitaciones i
                          where i.candidato_id = c.perfil_id and i.vacante_id = v.id)
    ), ordenadas as (
      select n.*, row_number() over (partition by n.perfil_id order by n.coincidencia desc, n.publicada_en desc, n.id) as lugar
        from nuevas n
       where n.coincidencia >= minimo
    ), resumen as (
      select x.perfil_id, jsonb_build_object(
               'total', count(*),
               'vacantes', jsonb_agg(jsonb_build_object(
                   'id', x.id, 'titulo', x.titulo, 'empresa', x.nombre_comercial, 'municipio', x.municipio,
                   'sueldo_min', x.sueldo_min, 'sueldo_max', x.sueldo_max
                 ) order by x.lugar) filter (where x.lugar <= 5)
             ) as datos
        from ordenadas x
       group by x.perfil_id
    ), con_baja as (
      -- Su renglón de preferencias trae la llave para apagarlo desde el correo.
      insert into public.preferencias_aviso (perfil_id, categoria)
      select perfil_id, 'vacantes' from resumen
      on conflict do nothing
    ), en_app as (
      insert into public.avisos (perfil_id, tipo, datos)
      select perfil_id, 'vacantes_para_ti', datos from resumen
    ), marcados as (
      insert into public.resumen_vacantes (perfil_id, revisado_en)
      select unnest(lote), p_ahora
      on conflict (perfil_id) do update set revisado_en = excluded.revisado_en
    )
    insert into public.correo_outbox (tipo, perfil_id, datos, enviar_desde)
    select 'vacantes_para_ti', perfil_id, datos, greatest(p_ahora, hoy + interval '8 hours') from resumen;

    revisados := revisados + cardinality(lote);
    -- Muy por debajo de los 8 segundos que dura una consulta.
    exit when clock_timestamp() > empezo + interval '2 seconds';
  end loop;
  return revisados;
end;
$$;

-- El aviso de la campana lo pone la función: el correo sale a las 8:00 y no se copia dos veces.
drop trigger copiar_a_avisos on public.correo_outbox;
create trigger copiar_a_avisos
  after insert on public.correo_outbox
  for each row
  when (new.perfil_id is not null and new.enviar_desde <= now()
        and new.tipo not in ('postulacion_movida', 'postulantes_nuevos', 'pendientes_admin', 'falla_servidor',
                             'invitacion_vacante', 'vacantes_para_ti'))
  execute function privado.copiar_correo_a_avisos();

revoke all on function public.resumir_vacantes(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.resumir_vacantes(timestamptz, integer) to service_role;
