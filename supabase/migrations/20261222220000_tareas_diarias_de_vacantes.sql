-- Parte C: tareas diarias de vacantes (ARQUITECTURA 7). Marca las vencidas (RN-07), avisa antes de que
-- venzan (NT-11) y atiende las que nadie abre (NT-37, D-047). Ver D-082.

---------------------------------------------------------------------------------------------------
-- vacante_seguimiento: qué se avisó ya de cada vacante, para que correr la tarea dos veces no repita
-- correos y saltarse un día no los pierda. Solo la usa la tarea.
---------------------------------------------------------------------------------------------------
create table public.vacante_seguimiento (
  vacante_id uuid primary key references public.vacantes (id) on delete cascade,
  -- Último aviso de vencimiento (5, 3 o 0 días) y de qué fecha era: si la fecha cambia, vuelve a avisar.
  aviso_dias smallint,
  aviso_vence_en timestamptz,
  -- Postulaciones sin abrir: recordatorio, pausa automática y última vez que la reactivaron.
  recordada_en timestamptz,
  pausada_en timestamptz,
  reactivada_en timestamptz
);

comment on table public.vacante_seguimiento is
  'Parte C. Avisos ya mandados de cada vacante. La escribe tareas_diarias_de_vacantes.';
alter table public.vacante_seguimiento enable row level security;
revoke all on public.vacante_seguimiento from public, anon, authenticated, service_role;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender'
));

---------------------------------------------------------------------------------------------------
-- Al reactivar una vacante, la cuenta de "sin atender" empieza de nuevo. Si no, la tarea la volvería a
-- pausar al día siguiente.
---------------------------------------------------------------------------------------------------
create function privado.vacante_reactivada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.vacante_seguimiento as s (vacante_id, reactivada_en) values (new.id, now())
  on conflict (vacante_id) do update set reactivada_en = excluded.reactivada_en;
  return null;
end;
$$;

create trigger vacante_reactivada
  after update of estado on public.vacantes
  for each row when (old.estado = 'pausada' and new.estado = 'publicada')
  execute function privado.vacante_reactivada();

---------------------------------------------------------------------------------------------------
-- A quién se le avisa de una sucursal: a sus encargados; si no tiene, a los dueños.
---------------------------------------------------------------------------------------------------
create function privado.responsables_de_sucursal(p_sucursal_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with encargados as (
    select m.perfil_id
      from public.miembro_sucursales ms
      join public.miembros m on m.perfil_id = ms.perfil_id and m.organizacion_id = ms.organizacion_id
     where ms.sucursal_id = p_sucursal_id and m.rol = 'encargado'
  )
  select perfil_id from encargados
  union all
  select m.perfil_id
    from public.sucursales s
    join public.miembros m on m.organizacion_id = s.organizacion_id and m.rol = 'dueno'
   where s.id = p_sucursal_id and not exists (select 1 from encargados)
$$;

-- Un solo correo por persona con todas sus vacantes, no uno por vacante.
create function privado.avisar_vacantes(p_tipo text, p_vacantes jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  select privado.encolar_correo(
    p_tipo, r.perfil_id, null,
    jsonb_build_object('vacantes', jsonb_agg(x.v order by (x.v ->> 'dias')::int nulls last, x.v ->> 'titulo'))
  )
    from jsonb_array_elements(p_vacantes) as x (v)
    join public.vacantes va on va.id = (x.v ->> 'id')::uuid
    cross join lateral privado.responsables_de_sucursal(va.sucursal_id) as r (perfil_id)
   group by r.perfil_id
$$;

---------------------------------------------------------------------------------------------------
-- tareas_diarias_de_vacantes: una vez al día, por la mañana. Devuelve cuántas tocó.
-- Lo pausado por seguridad (oculta_desde) no se toca: al reactivarse recupera sus días. Lo que pausó
-- la empresa sí vence (EMPRESA-CIERRE 4.2). Los días se cuentan por fecha del centro de México.
---------------------------------------------------------------------------------------------------
create function public.tareas_diarias_de_vacantes()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Mexico_City')::date;
  dias_recordar numeric := privado.ajuste_numero('vacantes.dias_recordar_sin_atender', 7);
  dias_pausar numeric := privado.ajuste_numero('vacantes.dias_pausar_sin_atender', 14);
  por_vencer jsonb;
  recordar jsonb;
  pausar jsonb;
  n_vencidas integer;
begin
  -- Si dos corren a la vez, la segunda espera y ya no encuentra qué avisar.
  perform pg_advisory_xact_lock(hashtextextended('tareas_diarias_de_vacantes', 0));

  -- Por vencer: el aviso que toca es el menor de 5, 3 o 0 días que ya se alcanzó.
  with candidatas as (
    select v.id, v.titulo, v.vence_en, d.dias,
           case when d.dias = 0 then 0 when d.dias <= 3 then 3 else 5 end as aviso
      from public.vacantes v
      cross join lateral (select (v.vence_en at time zone 'America/Mexico_City')::date - hoy as dias) d
     where v.estado in ('publicada', 'pausada') and v.oculta_desde is null and d.dias between 0 and 5
  ), nuevas as (
    insert into public.vacante_seguimiento as s (vacante_id, aviso_dias, aviso_vence_en)
    select c.id, c.aviso, c.vence_en from candidatas c
    on conflict (vacante_id) do update
       set aviso_dias = excluded.aviso_dias, aviso_vence_en = excluded.aviso_vence_en
     where s.aviso_vence_en is distinct from excluded.aviso_vence_en or s.aviso_dias > excluded.aviso_dias
    returning s.vacante_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'titulo', c.titulo, 'dias', c.dias)), '[]')
    into por_vencer
    from candidatas c join nuevas n on n.vacante_id = c.id;
  perform privado.avisar_vacantes('vacantes_por_vencer', por_vencer);

  update public.vacantes set estado = 'vencida'
   where estado in ('publicada', 'pausada') and oculta_desde is null and vence_en <= now();
  get diagnostics n_vencidas = row_count;

  -- Sin atender: hay postulaciones sin abrir y nadie de la empresa ha abierto ni movido ninguna de esa
  -- vacante desde entonces. Primero se recuerda; la pausa llega después, nunca sin recordatorio.
  -- Con dias_pausar en 0 solo se recuerda; con dias_recordar en 0 no se hace nada.
  with esperando as (
    select v.id, v.titulo, count(*) as sin_abrir,
           greatest(
             min(p.creado_en),
             (select max(e.creado_en) from public.postulacion_eventos e
                join public.postulaciones p2 on p2.id = e.postulacion_id
               where p2.vacante_id = v.id and e.actor_rol = 'empresa'),
             (select max(vp.creado_en) from public.vistas_perfil vp
                join public.postulaciones p3 on p3.id = vp.postulacion_id
               where p3.vacante_id = v.id),
             (select s.reactivada_en from public.vacante_seguimiento s where s.vacante_id = v.id)
           ) as desde
      from public.vacantes v
      join public.postulaciones p on p.vacante_id = v.id and p.estado = 'enviada'
     where v.estado = 'publicada' and v.oculta_desde is null
     group by v.id
  ), clasificadas as (
    select e.*, coalesce(s.recordada_en >= e.desde, false) as ya_recordada, s.recordada_en
      from esperando e left join public.vacante_seguimiento s on s.vacante_id = e.id
     where dias_recordar > 0
  ), decididas as (
    select c.*, jsonb_build_object('id', c.id, 'titulo', c.titulo, 'sin_abrir', c.sin_abrir) as v,
           case
             when not c.ya_recordada and c.desde <= now() - dias_recordar * interval '1 day' then 'recordar'
             when c.ya_recordada and dias_pausar > 0
                  and c.desde <= now() - dias_pausar * interval '1 day'
                  -- Con una hora de margen: la tarea no corre siempre al mismo segundo.
                  and c.recordada_en <= now() - greatest(dias_pausar - dias_recordar, 1) * interval '1 day'
                      + interval '1 hour' then 'pausar'
           end as accion
      from clasificadas c
  )
  select coalesce(jsonb_agg(d.v) filter (where d.accion = 'recordar'), '[]'),
         coalesce(jsonb_agg(d.v) filter (where d.accion = 'pausar'), '[]')
    into recordar, pausar
    from decididas d;

  insert into public.vacante_seguimiento as s (vacante_id, recordada_en)
  select (x.v ->> 'id')::uuid, now() from jsonb_array_elements(recordar) as x (v)
  on conflict (vacante_id) do update set recordada_en = excluded.recordada_en;

  update public.vacantes set estado = 'pausada'
   where id in (select (x.v ->> 'id')::uuid from jsonb_array_elements(pausar) as x (v));
  update public.vacante_seguimiento set pausada_en = now()
   where vacante_id in (select (x.v ->> 'id')::uuid from jsonb_array_elements(pausar) as x (v));
  perform privado.registrar_auditoria(
    'vacante.pausar_sin_atender', 'vacante', x.v ->> 'id', jsonb_build_object('sin_abrir', x.v -> 'sin_abrir')
  ) from jsonb_array_elements(pausar) as x (v);

  perform privado.avisar_vacantes('vacantes_sin_atender', (
    select coalesce(jsonb_agg(x.v || jsonb_build_object('pausada', x.pausada)), '[]')
      from (
        select r.v, false as pausada from jsonb_array_elements(recordar) as r (v)
        union all
        select p.v, true from jsonb_array_elements(pausar) as p (v)
      ) x
  ));

  return jsonb_build_object(
    'por_vencer', jsonb_array_length(por_vencer), 'vencidas', n_vencidas,
    'recordadas', jsonb_array_length(recordar), 'pausadas', jsonb_array_length(pausar)
  );
end;
$$;

revoke all on function
  privado.vacante_reactivada(), privado.responsables_de_sucursal(uuid), privado.avisar_vacantes(text, jsonb),
  public.tareas_diarias_de_vacantes()
  from public, anon, authenticated, service_role;
grant execute on function public.tareas_diarias_de_vacantes() to service_role;
