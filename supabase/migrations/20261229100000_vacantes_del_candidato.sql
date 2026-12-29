-- Parte A · Vacantes para ti, buscar y filtrar, hechas por la base y con páginas (RF-30, RF-31, RF-34,
-- D-163, D-181). Antes el Worker filtraba sobre las 100 más nuevas: las demás no salían nunca.
--
-- No cambia tablas ni funciones de otros. Todas usan la sesión de quien pregunta: nadie puede pedir la
-- lista de otra persona. Qué vacantes se ven sale de `privado.vacantes_sin_cuenta()` (C), que tiene
-- las mismas condiciones que la política de `vacantes` para candidatos.

---------------------------------------------------------------------------------------------------
-- Todas las vacantes que puede ver, con su coincidencia. Es la misma cuenta que
-- `privado.calcular_coincidencia` (C) y que `servicios/coincidencia.ts` (A), pero lee el CV una sola
-- vez en lugar de una por vacante: con 2,000 vacantes baja de unos 170 ms a unos 20.
-- 110_vacantes_del_candidato comprueba que las dos funciones den lo mismo. Si cambia una, cambia la
-- otra. De otro sector: null, porque no se compara.
---------------------------------------------------------------------------------------------------
create function privado.mis_vacantes()
returns table (vacante_id uuid, coincidencia smallint)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as materialized (
    select c.sector, privado.normalizar(c.municipio) as municipio, c.turnos, c.sueldo_min,
           (select coalesce(array_agg(distinct privado.normalizar(x)), '{}')
              from (select unnest(c.habilidades) as x
                    union all
                    select ce.nombre from public.certificaciones ce where ce.candidato_id = c.perfil_id) t
           ) as tuyas,
           (select coalesce(sum(greatest(0,
                     (extract(year from coalesce(e.fin, current_date)) - extract(year from e.inicio)) * 12
                     + extract(month from coalesce(e.fin, current_date)) - extract(month from e.inicio)
                   )), 0)
              from public.experiencias e where e.candidato_id = c.perfil_id) as meses,
           (select coalesce(max(array_position(g.grados, f.grado)), 0)
              from public.formaciones f where f.candidato_id = c.perfil_id) as grado,
           g.grados, privado.pesos_coincidencia() as pesos
      from public.candidatos c
     cross join (select array['primaria', 'secundaria', 'preparatoria', 'tecnico', 'licenciatura',
                              'maestria', 'doctorado']) g (grados)
     where c.perfil_id = auth.uid() and privado.rol_actual() = 'candidato'
  )
  select v.id,
         case when v.sector = yo.sector then round(
             (yo.pesos ->> 'zona')::numeric
               * case when yo.municipio = privado.normalizar(v.municipio) then 1 else 0.5 end
           + (yo.pesos ->> 'turno')::numeric
               * case when v.turno is null or v.turno = any (yo.turnos) then 1
                      when v.turno = 'mixto' or 'mixto' = any (yo.turnos) then 0.5
                      else 0 end
           + (yo.pesos ->> 'sueldo')::numeric
               * case when v.sueldo_min is null or yo.sueldo_min is null or yo.sueldo_min <= v.sueldo_min then 1
                      else greatest(0, 1 - (yo.sueldo_min - v.sueldo_min)::numeric / v.sueldo_min / 0.5) end
           + (yo.pesos ->> 'habilidades')::numeric
               * case when cardinality(v.habilidades) = 0 then 1
                      else (select count(*)::numeric / cardinality(v.habilidades)
                              -- `offset 0`: cada una se normaliza una sola vez.
                              from (select privado.normalizar(x) as n from unnest(v.habilidades) x offset 0) h
                             where exists (select 1 from unnest(yo.tuyas) t
                                            where strpos(t, h.n) > 0 or strpos(h.n, t) > 0)) end
           + (yo.pesos ->> 'experiencia')::numeric
               * case when v.experiencia_min_meses = 0 then 1
                      else least(1, yo.meses / v.experiencia_min_meses) end
           + (yo.pesos ->> 'escolaridad')::numeric
               * case when v.escolaridad_min is null
                        or yo.grado >= array_position(yo.grados, v.escolaridad_min) then 1
                      else 0 end
         )::smallint end
    from yo
   cross join privado.vacantes_sin_cuenta() v
$$;

---------------------------------------------------------------------------------------------------
-- buscar_vacantes: una página, de la que más coincide a la que menos y luego la más nueva. Las de otro
-- sector van al final, sin porcentaje.
--   * p_desde / p_menos_de: "Vacantes para ti" pide desde 40; "Ver otras", menos de 40 (D-131). Las de
--     otro sector cuentan como menos de cualquier número.
--   * p_ids: esas vacantes y nada más (guardadas, postulaciones, las de una empresa).
--   * Para la página siguiente se mandan los tres valores del último renglón (`p_despues_…`).
--   * `total`: cuántas cumplen en todas las páginas.
---------------------------------------------------------------------------------------------------
create function public.buscar_vacantes(
  p_texto text default null,
  p_sector text default null,
  p_municipio text default null,
  p_turno text default null,
  p_contrato text default null,
  p_sueldo integer default null,
  p_semana boolean default false,
  p_desde integer default null,
  p_menos_de integer default null,
  p_sin_postular boolean default false,
  p_ids uuid[] default null,
  p_despues_coincidencia integer default null,
  p_despues_fecha timestamptz default null,
  p_despues_id uuid default null,
  p_limite integer default 20
)
returns table (
  id uuid, titulo text, empresa_nombre text, tiene_logo boolean, municipio text, sueldo_min integer,
  sueldo_max integer, turno text, coincidencia smallint, publicada_en timestamptz, total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with palabras as materialized (
    select array_remove(regexp_split_to_array(privado.normalizar(left(p_texto, 80)), '\s+'), '') as lista
  ), encontradas as materialized (
    select v.id, v.titulo, o.nombre_comercial, o.logo_path is not null as tiene_logo, v.municipio,
           v.sueldo_min, v.sueldo_max, v.turno, m.coincidencia, v.publicada_en,
           coalesce(m.coincidencia, -1)::integer as orden
      from privado.mis_vacantes() m
      join public.vacantes v on v.id = m.vacante_id
      join public.organizaciones o on o.id = v.organizacion_id
     where (p_sector is null or v.sector = p_sector)
       and (p_municipio is null or privado.normalizar(v.municipio) = privado.normalizar(p_municipio))
       and (p_turno is null or v.turno = p_turno)
       and (p_contrato is null or v.contrato = p_contrato)
       and (p_sueldo is null or coalesce(v.sueldo_max, v.sueldo_min) >= p_sueldo)
       and (not coalesce(p_semana, false) or v.publicada_en > now() - interval '7 days')
       and (p_desde is null or m.coincidencia >= p_desde)
       and (p_menos_de is null or coalesce(m.coincidencia, -1) < p_menos_de)
       and (p_ids is null or v.id = any (p_ids))
       and (not coalesce(p_sin_postular, false) or not exists (
             select 1 from public.postulaciones p
              where p.vacante_id = v.id and p.candidato_id = auth.uid()))
       -- Todas las palabras, en cualquiera de estos datos y sin importar acentos.
       and (p_texto is null or not exists (
             select 1 from palabras, unnest(palabras.lista) palabra
              where strpos(privado.normalizar(concat_ws(' ', v.titulo, o.nombre_comercial, v.area,
                      v.descripcion, v.municipio, array_to_string(v.habilidades, ' '))), palabra) = 0))
  )
  select e.id, e.titulo, e.nombre_comercial, e.tiene_logo, e.municipio, e.sueldo_min, e.sueldo_max,
         e.turno, e.coincidencia, e.publicada_en, (select count(*)::integer from encontradas)
    from encontradas e
   where p_despues_id is null
      or (e.orden, e.publicada_en, e.id) < (p_despues_coincidencia, p_despues_fecha, p_despues_id)
   order by e.orden desc, e.publicada_en desc, e.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), case when p_ids is null then 50 else 500 end)
$$;

---------------------------------------------------------------------------------------------------
-- resumen_de_vacantes: los números del Inicio y las opciones de los filtros, contando todas.
---------------------------------------------------------------------------------------------------
create function public.resumen_de_vacantes(p_minimo integer, p_muy_bien integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with todas as materialized (
    select m.coincidencia, v.turno, btrim(v.municipio) as municipio
      from privado.mis_vacantes() m
      join public.vacantes v on v.id = m.vacante_id
  )
  select jsonb_build_object(
    'publicadas', count(*),
    'de_tu_sector', count(coincidencia),
    'para_ti', count(*) filter (where coincidencia >= p_minimo),
    'muy_bien', count(*) filter (where coincidencia >= p_muy_bien),
    -- Uno por municipio aunque lo hayan escrito distinto (D-004).
    'municipios', (select coalesce(jsonb_agg(x.nombre), '[]') from (
        select min(t.municipio) as nombre from todas t
         where t.municipio is not null group by privado.normalizar(t.municipio)) x),
    'municipios_de_tu_sector', (select coalesce(jsonb_agg(x.nombre), '[]') from (
        select min(t.municipio) as nombre from todas t
         where t.municipio is not null and t.coincidencia is not null
         group by privado.normalizar(t.municipio)) x),
    'turnos_de_tu_sector', coalesce(
        jsonb_agg(distinct turno) filter (where turno is not null and coincidencia is not null), '[]')
  ) from todas
$$;

revoke all on function privado.mis_vacantes() from public, anon, authenticated, service_role;
revoke all on function
  public.buscar_vacantes(text, text, text, text, text, integer, boolean, integer, integer, boolean, uuid[],
                         integer, timestamptz, uuid, integer),
  public.resumen_de_vacantes(integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function
  public.buscar_vacantes(text, text, text, text, text, integer, boolean, integer, integer, boolean, uuid[],
                         integer, timestamptz, uuid, integer),
  public.resumen_de_vacantes(integer, integer)
  to authenticated;
