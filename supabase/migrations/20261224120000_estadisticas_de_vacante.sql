-- Parte B · Fase 4: estadísticas por vacante (EMPRESA-CIERRE 4.5). Un bloque dentro de la pantalla
-- de cada vacante, para quien puede verla: vistas, postulaciones, cuántas cumplen el descarte,
-- cuántas hay en cada etapa, el tiempo promedio a la primera respuesta y contratados contra plazas.
-- El dueño ve además un comparativo entre sus sucursales (EMPRESA-REGISTRO 4).
--
-- Son funciones de solo lectura (security definer): no crean tablas, así que no hay RLS nueva. El
-- permiso se cuida con `privado.atiendo_vacante` (ya existe): una vacante de una sucursal que la
-- persona no atiende, o de otra empresa, o en pausa, devuelve vacío. "Nadie ve datos de candidatos
-- con la sucursal en pausa" (ARQUITECTURA 6.1) se respeta porque `mis_sucursales_activas` las
-- excluye. Los números son conteos, nunca datos de una persona.

---------------------------------------------------------------------------------------------------
-- Estadísticas de una vacante. Una fila; vacío si no la puedes ver.
---------------------------------------------------------------------------------------------------
create function public.estadisticas_de_vacante(p_vacante_id uuid)
returns table (
  vistas integer,
  postulaciones integer,
  cumplen_descarte integer,
  -- Null = la vacante no tiene preguntas de descarte (el conteo de arriba no aplica).
  tiene_preguntas boolean,
  etapa_enviada integer,
  etapa_vista integer,
  etapa_en_revision integer,
  etapa_entrevista integer,
  etapa_contratado integer,
  etapa_descartado integer,
  -- Minutos promedio desde que llega una postulación hasta la primera vez que la empresa la mueve.
  -- Null = todavía no responden ninguna.
  minutos_primera_respuesta integer,
  contratados integer,
  plazas integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with permiso as (
    select privado.atiendo_vacante(p_vacante_id) as si
  ),
  v as (
    select va.id, va.plazas,
           exists (select 1 from public.preguntas_descarte pd where pd.vacante_id = va.id) as tiene_preg
      from public.vacantes va
     where va.id = p_vacante_id and (select si from permiso)
  ),
  -- Las retiradas no cuentan: la empresa ya no las ve (D-028).
  post as (
    select p.id, p.estado, p.cumple_descarte, p.creado_en
      from public.postulaciones p
     where p.vacante_id = p_vacante_id and p.estado <> 'retirada'
       and (select si from permiso)
  ),
  -- Primera vez que la empresa movió cada postulación (sale de "enviada").
  respuesta as (
    select pe.postulacion_id, min(pe.creado_en) as t
      from public.postulacion_eventos pe
      join post on post.id = pe.postulacion_id
     where pe.actor_rol = 'empresa' and pe.a_estado <> 'enviada'
     group by pe.postulacion_id
  )
  select
    (select count(*)::int from public.vacante_vistas vv where vv.vacante_id = p_vacante_id
       and (select si from permiso)),
    (select count(*)::int from post),
    (select count(*)::int from post where cumple_descarte is true),
    (select tiene_preg from v),
    (select count(*)::int from post where estado = 'enviada'),
    (select count(*)::int from post where estado = 'vista'),
    (select count(*)::int from post where estado = 'en_revision'),
    (select count(*)::int from post where estado = 'entrevista'),
    (select count(*)::int from post where estado = 'contratado'),
    (select count(*)::int from post where estado = 'descartado'),
    (select round(avg(extract(epoch from (r.t - p.creado_en)) / 60))::int
       from respuesta r join post p on p.id = r.postulacion_id),
    (select count(*)::int from post where estado = 'contratado'),
    (select plazas from v)
  where exists (select 1 from v)
$$;

comment on function public.estadisticas_de_vacante(uuid) is
  'Parte B. Métricas de una vacante (EMPRESA-CIERRE 4.5). Vacío si no puedes verla. Solo conteos.';

---------------------------------------------------------------------------------------------------
-- Comparativo entre sucursales, solo para el dueño (EMPRESA-REGISTRO 4). Una fila por sucursal
-- activa de su organización, con lo que lleva cada una. Sin datos de personas.
---------------------------------------------------------------------------------------------------
create function public.comparativo_sucursales()
returns table (
  sucursal_id uuid,
  nombre_corto text,
  municipio text,
  vacantes_activas integer,
  postulaciones integer,
  contratados integer,
  minutos_primera_respuesta integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with permiso as (
    select privado.mi_organizacion() as org,
           privado.mi_rol_en_organizacion() = 'dueno' as es_dueno
  )
  select
    s.id,
    s.nombre_corto,
    s.municipio,
    (select count(*)::int from public.vacantes va
      where va.sucursal_id = s.id and va.estado = 'publicada'),
    (select count(*)::int from public.postulaciones p
       join public.vacantes va on va.id = p.vacante_id
      where va.sucursal_id = s.id and p.estado <> 'retirada'),
    (select count(*)::int from public.postulaciones p
       join public.vacantes va on va.id = p.vacante_id
      where va.sucursal_id = s.id and p.estado = 'contratado'),
    (select round(avg(extract(epoch from (pr.t - p.creado_en)) / 60))::int
       from public.postulaciones p
       join public.vacantes va on va.id = p.vacante_id
       join lateral (
         select min(pe.creado_en) as t from public.postulacion_eventos pe
          where pe.postulacion_id = p.id and pe.actor_rol = 'empresa' and pe.a_estado <> 'enviada'
       ) pr on true
      where va.sucursal_id = s.id and pr.t is not null)
  from public.sucursales s, permiso
  where s.organizacion_id = permiso.org and permiso.es_dueno and s.estado = 'activa'
  order by s.creado_en
$$;

comment on function public.comparativo_sucursales() is
  'Parte B. Comparativo entre sucursales para el dueño (EMPRESA-REGISTRO 4). Vacío si no eres dueño.';

revoke all on function
  public.estadisticas_de_vacante(uuid), public.comparativo_sucursales()
  from public, anon, authenticated, service_role;
grant execute on function
  public.estadisticas_de_vacante(uuid), public.comparativo_sucursales()
  to authenticated;
