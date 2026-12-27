-- Parte C, sobre funciones de B · ajustes de la revisión (D-141). Juan Pablo: revisa. Conservan sus
-- columnas, así que las pantallas no cambian. Cada una es igual a la anterior salvo lo que se indica.

-- 1. Reportes (20261224160000): la única fecha que recibe la empresa es la de la resolución.
create or replace function public.reportes_de_mi_empresa()
returns table (
  id uuid,
  nivel text,
  motivo text,
  afecta text,
  afectado text,
  estado_seguridad text,
  ocurrio_en date,
  creado_en timestamptz,
  respondido boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.nivel,
    m.texto,
    case when r.vacante_id is not null then 'vacante' else 'sucursal' end,
    coalesce(v.titulo, s.nombre_propio, s.nombre_corto, 'tu empresa'),
    coalesce(v.estado_seguridad, s.estado_seguridad, o.estado_seguridad),
    null::date,
    r.resuelto_en,
    exists (select 1 from public.reporte_respuestas rr where rr.reporte_id = r.id)
  from public.reportes r
  join public.reporte_motivos m on m.clave = r.motivo
  join public.organizaciones o on o.id = r.organizacion_id
  left join public.sucursales s on s.id = r.sucursal_id
  left join public.vacantes v on v.id = r.vacante_id
  where r.tipo = 'vacante'
    and r.estado = 'procede'
    and r.organizacion_id = (select privado.mi_organizacion())
    and (
      (select privado.mi_rol_en_organizacion()) = 'dueno'
      or r.sucursal_id in (select privado.mis_sucursales())
    )
  order by r.resuelto_en desc
$$;

-- 2. Responde el dueño o el encargado de la sucursal. Antes, cualquiera que la atendiera.
create or replace function public.responder_reporte(p_reporte_id uuid, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reportes;
begin
  if char_length(btrim(coalesce(p_texto, ''))) not between 1 and 2000 then
    raise exception 'Escribe tu respuesta' using errcode = 'check_violation', hint = 'texto_invalido';
  end if;
  select * into r from public.reportes
   where id = p_reporte_id and tipo = 'vacante' and estado = 'procede'
     and organizacion_id = (select privado.mi_organizacion());
  if not found then
    raise exception 'No encontramos ese reporte' using errcode = 'no_data_found', hint = 'sin_reporte';
  end if;
  if (select privado.mi_rol_en_organizacion()) is distinct from 'dueno'
     and (privado.mi_rol_en_organizacion() is distinct from 'encargado' or r.sucursal_id is null
          or r.sucursal_id not in (select privado.mis_sucursales())) then
    raise exception 'No puedes responder este reporte'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  insert into public.reporte_respuestas (reporte_id, organizacion_id, texto, creado_por)
  values (r.id, r.organizacion_id, btrim(p_texto), auth.uid());
end;
$$;

-- 3. Mensajes (20261223170000): un teléfono son 10 dígitos agrupados como se escribe un teléfono.
-- Antes se juntaban todos los números del mensaje, y "de 8 a 5, de 12000 a 15000" parecía uno.
create or replace function privado.parece_contacto(p_texto text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    p_texto ~ '\d{10}'
    -- 55 1234 5678 · (55) 1234-5678
    or p_texto ~ '\y\d{2}\)?[ .-]{1,3}\d{4}[ .-]{0,3}\d{4}\y'
    -- 722 123 4567 · (722) 123 45 67
    or p_texto ~ '\y\d{3}\)?[ .-]{1,3}\d{3}[ .-]{0,3}\d{2}[ .-]{0,3}\d{2}\y'
    -- 55 12 34 56 78, y de uno en uno
    or p_texto ~ '\y\d{2}([ .-]{1,3}\d{2}){4}\y'
    or p_texto ~ '\d([ .-]{1,3}\d){9}'
    or p_texto ~* '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[a-z]{2,}'
    or p_texto ~* '(https?://|www\.|\y[[:alnum:]-]+\.(com|mx|net|org|io|co)\y)'
    or p_texto ~* '\y(whats\s?app|wasap|wa\.me|telegram|t\.me)\y'
$$;

-- 4. Buscar talento (20261223220000): la ruta de la foto sale vacía (D-050). La pantalla no la usa.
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
