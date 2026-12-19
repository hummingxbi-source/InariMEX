-- Parte A (con apoyo a C) · Mis postulaciones (RF-36). Decisión D-027 en docs/DECISIONES.md.
--
-- Problema: el candidato solo lee vacantes publicadas y vigentes (política de B en `vacantes`) y
-- empresas con vacante publicada. Si la empresa pausa, cierra o deja vencer la vacante, en
-- "Mis postulaciones" se perdería de qué puesto y de qué empresa era.
--
-- En vez de abrir las políticas de `vacantes` y `empresas` (tablas de B), esta función le
-- devuelve al candidato de la sesión solo unos datos de las vacantes A LAS QUE SE POSTULÓ:
-- puesto, empresa, municipio, sueldo, turno y si sigue abierta. Nada más de la vacante ni de la
-- empresa. El historial de estados se lee directo de `postulacion_eventos` (su RLS ya lo permite).

create function public.mis_postulaciones()
returns table (
  id uuid,
  vacante_id uuid,
  estado text,
  coincidencia smallint,
  creado_en timestamptz,
  actualizado_en timestamptz,
  titulo text,
  empresa_nombre text,
  municipio text,
  sueldo_min integer,
  sueldo_max integer,
  turno text,
  vacante_abierta boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.vacante_id,
    p.estado,
    p.coincidencia,
    p.creado_en,
    p.actualizado_en,
    v.titulo,
    e.nombre_comercial,
    v.municipio,
    v.sueldo_min,
    v.sueldo_max,
    v.turno,
    coalesce(v.estado = 'publicada' and v.vence_en > now(), false)
  from public.postulaciones p
  join public.vacantes v on v.id = p.vacante_id
  join public.empresas e on e.id = p.empresa_id
  where p.candidato_id = auth.uid()
    and privado.rol_actual() = 'candidato'
  order by p.actualizado_en desc
$$;

comment on function public.mis_postulaciones() is
  'Parte A. Postulaciones del candidato de la sesión con un resumen de la vacante, aunque ya no '
  'esté publicada (RF-36). No recibe ids: el candidato sale de auth.uid().';

revoke all on function public.mis_postulaciones() from public, anon, authenticated, service_role;
grant execute on function public.mis_postulaciones() to authenticated;
