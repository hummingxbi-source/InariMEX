-- Parte C: correo a los administradores cuando algo espera su revisión (NT-46). Ver D-089.
-- Una tarea compara cada hora lo que está pendiente con lo que ya se avisó. Así no importa por dónde
-- llegó a la cola, y varias cosas juntas son un solo correo.

create table public.avisos_admin (
  clave text primary key,
  avisado_en timestamptz not null default now()
);
comment on table public.avisos_admin is
  'Parte C. Qué pendientes del panel ya se avisaron por correo. Se borran cuando se resuelven. Nadie la lee desde la app.';
alter table public.avisos_admin enable row level security;
revoke all on public.avisos_admin from public, anon, authenticated, service_role;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin'
));

-- El panel ya es la lista de pendientes: no se copia al centro de avisos.
drop trigger copiar_a_avisos on public.correo_outbox;
create trigger copiar_a_avisos
  after insert on public.correo_outbox
  for each row
  when (new.perfil_id is not null and new.enviar_desde <= now()
        and new.tipo not in ('postulacion_movida', 'postulantes_nuevos', 'pendientes_admin'))
  execute function privado.copiar_correo_a_avisos();

---------------------------------------------------------------------------------------------------
-- Se puede apagar, como los demás correos no esenciales (RF-62).
---------------------------------------------------------------------------------------------------
alter table public.preferencias_aviso drop constraint preferencias_aviso_categoria_check;
alter table public.preferencias_aviso add constraint preferencias_aviso_categoria_check
  check (categoria in ('postulaciones', 'postulantes', 'administracion'));

create or replace function privado.categoria_de_correo(p_tipo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_tipo when 'postulacion_movida' then 'postulaciones' when 'postulantes_nuevos' then 'postulantes'
                     when 'pendientes_admin' then 'administracion' end
$$;

-- La categoría que le toca a quien pregunta. Un administrador, solo con su segundo factor.
create or replace function public.mis_preferencias_avisos()
returns table (categoria text, frecuencia text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.categoria, coalesce(p.frecuencia, 'siempre')
    from (select case when privado.es_admin() then 'administracion'
                      when privado.rol_actual() = 'candidato' then 'postulaciones'
                      when privado.rol_actual() = 'empresa' then 'postulantes' end) c (categoria)
    left join public.preferencias_aviso p on p.perfil_id = auth.uid() and p.categoria = c.categoria
   where c.categoria is not null
$$;

---------------------------------------------------------------------------------------------------
-- Coincidencias con la 69-B: la misma consulta de 20261223030000, sin revisar quién pregunta, para que
-- la use también la tarea.
---------------------------------------------------------------------------------------------------
create function privado.coincidencias_69b()
returns table (organizacion_id uuid, empresa text, rfc_id uuid, rfc text, situacion text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.nombre_comercial, r.id, r.rfc, l.situacion
    from public.organizacion_rfc r
    join public.lista_69b l on l.rfc = r.rfc
    join public.organizaciones o on o.id = r.organizacion_id
   where r.estado = 'verificado' and o.estado_verificacion = 'verificada'
     and o.estado_seguridad in ('normal', 'pausada')
     and not exists (
       select 1 from public.verificaciones v
        where v.organizacion_id = o.id and v.creado_en >= l.desde and v.resultado = 'aprobada'
          and (v.tipo = 'lista_69b'
               or (v.tipo = 'resolucion' and v.sucursal_id is null and (v.rfc_id is null or v.rfc_id = r.id)))
     )
$$;

create or replace function public.coincidencias_69b(p_organizacion_id uuid default null)
returns table (organizacion_id uuid, empresa text, rfc text, situacion text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
  select c.organizacion_id, c.empresa, c.rfc, c.situacion
    from privado.coincidencias_69b() c
   where p_organizacion_id is null or c.organizacion_id = p_organizacion_id
   order by c.situacion, c.empresa, c.rfc
   limit 100;
end;
$$;

---------------------------------------------------------------------------------------------------
-- Lo que espera en /admin. Las condiciones son las de la cola del panel
-- (plataforma/repositorios/verificacion.ts): si cambian allá, cambian aquí.
-- La clave lleva la última resolución: si se rechaza y la empresa lo corrige, se vuelve a avisar.
---------------------------------------------------------------------------------------------------
create function privado.pendientes_admin()
returns table (clave text, tipo text, empresa text)
language sql
stable
security definer
set search_path = ''
as $$
  with pendientes as (
    select 'empresa' as tipo, o.id, o.id as organizacion_id, o.nombre_comercial as empresa
      from public.organizaciones o
     where o.estado_verificacion = 'en_revision'
    union all
    select 'sucursal', s.id, o.id, o.nombre_comercial
      from public.sucursales s join public.organizaciones o on o.id = s.organizacion_id
     where s.estado_verificacion = 'pendiente' and s.estado = 'activa'
       and s.domicilio is not null and s.cp is not null and o.estado_verificacion = 'verificada'
    union all
    select 'rfc', r.id, o.id, o.nombre_comercial
      from public.organizacion_rfc r join public.organizaciones o on o.id = r.organizacion_id
     where r.estado = 'pendiente' and r.constancia_path is not null and o.estado_verificacion = 'verificada'
  )
  select p.tipo || ':' || p.id || ':' || coalesce((
           select max(v.id) from public.verificaciones v
            where v.organizacion_id = p.organizacion_id and v.tipo = 'resolucion'
              and v.sucursal_id is not distinct from case when p.tipo = 'sucursal' then p.id end
              and v.rfc_id is not distinct from case when p.tipo = 'rfc' then p.id end
         ), 0), p.tipo, p.empresa
    from pendientes p
  union all
  select 'lista_69b:' || c.rfc_id || ':' || c.situacion, 'lista_69b', c.empresa
    from privado.coincidencias_69b() c
$$;

-- Un correo a cada administrador con lo que llegó desde la última vez. Devuelve cuántas cosas nuevas había.
create function public.avisar_administradores()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevas jsonb;
  cuantas integer;
  total integer;
begin
  -- Dos tareas a la vez no avisan dos veces.
  perform pg_advisory_xact_lock(hashtextextended('avisar_administradores', 0));
  delete from public.avisos_admin a where a.clave not in (select p.clave from privado.pendientes_admin() p);
  with todas as (
    select * from privado.pendientes_admin()
  ), guardadas as (
    insert into public.avisos_admin (clave) select t.clave from todas t on conflict do nothing returning clave
  )
  select count(g.clave), count(*),
         -- Primero la lista 69-B, que es lo más delicado. El correo solo enseña unas cuantas.
         (select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'empresa', x.empresa) order by x.n)
            from (select t2.tipo, t2.empresa,
                         row_number() over (order by t2.tipo <> 'lista_69b', t2.empresa, t2.clave) as n
                    from todas t2 join guardadas g2 using (clave)) x
           where x.n <= 100)
    into cuantas, total, nuevas
    from todas t left join guardadas g using (clave);

  if cuantas > 0 then
    perform privado.encolar_correo('pendientes_admin', u.id, null,
              jsonb_build_object('nuevas', nuevas, 'total', total))
       from auth.users u
       join public.perfiles p on p.id = u.id
      where u.raw_app_meta_data ->> 'rol' = 'admin'
        and (u.banned_until is null or u.banned_until < now())
        and privado.frecuencia_de_avisos(u.id, 'administracion') <> 'nunca';
  end if;
  return cuantas;
end;
$$;

revoke all on function privado.coincidencias_69b(), privado.pendientes_admin(), public.avisar_administradores()
  from public, anon, authenticated, service_role;
grant execute on function public.avisar_administradores() to service_role;
