-- Parte B · Fase 3: buscar en la base de talentos (RF-45). Devuelve RESÚMENES (sin contacto, sin
-- celular ni correo). Abrir el CV completo (que gasta del límite del plan) sigue siendo
-- `abrir_cv_de_la_base` (Fase 0). Guardar e invitar también existen desde la Fase 0.
--
-- Quién puede buscar: una empresa verificada, con plan en prueba o activo y al menos una sucursal
-- activa (igual que `puedo_usar_la_base`, pero a nivel de empresa). Si no, la búsqueda sale vacía.

create function privado.puedo_buscar_talento()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from privado.mis_sucursales_activas())
     and exists (
       select 1 from public.organizaciones e
        where e.id = privado.mi_organizacion() and e.estado_verificacion = 'verificada'
     )
     and coalesce(
       (select p.estado in ('prueba', 'activo') from privado.plan_de(privado.mi_organizacion()) p),
       false
     )
$$;

-- Busca candidatos visibles. Filtros duros: sector, municipio y palabras (sin acentos). Turno y
-- sueldo son "blandos": no quitan a nadie, pero marcan `cumple` para ordenar a quienes encajan
-- primero (RF-45). `guardado` y `ya_abierto` dejan que la pantalla muestre el estado.
create function public.buscar_talento(
  p_texto text default null,
  p_sector text default null,
  p_municipio text default null,
  p_turno text default null,
  p_sueldo_hasta integer default null,
  p_pagina integer default 0
)
returns table (
  perfil_id uuid, nombre text, municipio text, puesto_deseado text, sector text, foto_path text,
  sin_experiencia boolean, sueldo_min integer, sueldo_max integer, turnos text[], habilidades text[],
  disponibilidad text, cumple boolean, guardado boolean, ya_abierto boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with permiso as (select privado.puedo_buscar_talento() as si),
  org as (select privado.mi_organizacion() as id),
  palabra as (select nullif(btrim(privado.normalizar(coalesce(p_texto, ''))), '') as q)
  select
    c.perfil_id, pf.nombre, c.municipio, c.puesto_deseado, c.sector, c.foto_path, c.sin_experiencia,
    c.sueldo_min, c.sueldo_max, c.turnos, c.habilidades, c.disponibilidad,
    -- cumple los filtros blandos (turno y sueldo), cuando se piden
    ((p_turno is null or p_turno = any (c.turnos) or 'mixto' = any (c.turnos))
     and (p_sueldo_hasta is null or c.sueldo_min is null or c.sueldo_min <= p_sueldo_hasta)) as cumple,
    exists (
      select 1 from public.listas_guardadas lg
       join public.sucursales s on s.id = lg.sucursal_id
      where lg.candidato_id = c.perfil_id and s.organizacion_id = (select id from org)
    ) as guardado,
    exists (
      select 1 from public.vistas_perfil vp
      where vp.candidato_id = c.perfil_id and vp.origen = 'base'
        and vp.organizacion_id = (select id from org) and vp.creado_en > now() - interval '30 days'
    ) as ya_abierto
  from public.candidatos c
  join public.perfiles pf on pf.id = c.perfil_id
  where (select si from permiso)
    and c.visible
    and (p_sector is null or c.sector = p_sector)
    and (p_municipio is null or privado.normalizar(c.municipio) = privado.normalizar(p_municipio))
    and (
      (select q from palabra) is null
      or privado.normalizar(coalesce(c.puesto_deseado, '')) like '%' || (select q from palabra) || '%'
      or privado.normalizar(coalesce(c.resumen, '')) like '%' || (select q from palabra) || '%'
      or exists (
        select 1 from unnest(c.habilidades) as h
         where privado.normalizar(h) like '%' || (select q from palabra) || '%'
      )
    )
  order by cumple desc, c.actualizado_en desc
  limit 24 offset greatest(0, coalesce(p_pagina, 0)) * 24
$$;

comment on function public.buscar_talento(text, text, text, text, integer, integer) is
  'Parte B. Búsqueda en la base de talentos (RF-45). Resúmenes sin contacto; abrir el CV gasta límite.';

-- Guardar en una lista (RF-45): elige la sucursal del lado del servidor (la del usuario, o la
-- primera activa de la organización si es dueño sin sucursal asignada). No gasta del límite.
create function public.guardar_en_talento(p_candidato_id uuid, p_vacante_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.mi_organizacion();
  suc uuid;
begin
  if mia is null or not privado.puedo_usar_la_base(p_candidato_id) then
    raise exception 'No puedes guardar a esa persona'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  suc := coalesce(
    (select ms.sucursal_id from public.miembro_sucursales ms
      where ms.perfil_id = auth.uid() and ms.organizacion_id = mia order by ms.creado_en limit 1),
    (select s.id from public.sucursales s
      where s.organizacion_id = mia and s.estado = 'activa' order by s.creado_en limit 1)
  );
  if suc is null then
    raise exception 'Tu empresa todavía no tiene una sucursal activa'
      using errcode = 'check_violation', hint = 'sin_sucursal';
  end if;
  insert into public.listas_guardadas (sucursal_id, candidato_id, vacante_id)
  values (suc, p_candidato_id, p_vacante_id)
  on conflict (sucursal_id, candidato_id) do nothing;
end;
$$;

create function public.quitar_de_talento(p_candidato_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.listas_guardadas lg
   using public.sucursales s
   where lg.sucursal_id = s.id
     and s.organizacion_id = privado.mi_organizacion()
     and lg.candidato_id = p_candidato_id;
$$;

revoke all on function privado.puedo_buscar_talento() from public, anon, authenticated, service_role;
revoke all on function
  public.buscar_talento(text, text, text, text, integer, integer),
  public.guardar_en_talento(uuid, uuid), public.quitar_de_talento(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.buscar_talento(text, text, text, text, integer, integer),
  public.guardar_en_talento(uuid, uuid), public.quitar_de_talento(uuid)
  to authenticated;
