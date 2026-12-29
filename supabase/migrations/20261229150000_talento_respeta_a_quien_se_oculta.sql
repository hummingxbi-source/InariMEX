-- Parte A, sobre dos funciones de B (REQUIERE SU APROBACIÓN) · la base de talentos respeta a quien se ocultó
-- de una empresa (D-048, D-189). La lista de empresas ocultas es de 20261229140000.
--
-- Con esto, esa empresa no lo encuentra, no abre su CV ni lo invita o lo guarda, y deja de ver el CV que ya
-- había abierto desde la base. Recibe la misma pista que con cualquier perfil que no está visible
-- (`sin_permiso`): nada le dice que la ocultaron. Si se postula a una vacante suya, sí lo ve (RN-05).

-- 1. La puerta de abrir, guardar e invitar. Es la de 20261219150000 más la última condición.
create or replace function privado.puedo_usar_la_base(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from privado.mis_sucursales_activas())
     and exists (select 1 from public.organizaciones e where e.id = privado.mi_organizacion() and e.estado_verificacion = 'verificada')
     and coalesce((select p.estado in ('prueba', 'activo') from privado.plan_de(privado.mi_organizacion()) p), false)
     and exists (select 1 from public.candidatos c where c.perfil_id = p_candidato_id and c.visible)
     and not privado.oculto_para(p_candidato_id, privado.mi_organizacion())
$$;

-- 2. Buscar. Es la de 20261227090000 más una condición.
create or replace function public.buscar_talento(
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
    c.perfil_id, pf.nombre, c.municipio, c.puesto_deseado, c.sector, null::text, c.sin_experiencia,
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
    -- No sale a las empresas a las que les ocultó su CV (D-189).
    and not exists (
      select 1 from public.candidato_empresas_ocultas x
       where x.candidato_id = c.perfil_id and x.organizacion_id = (select id from org)
    )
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
