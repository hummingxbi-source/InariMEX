-- Partes A y C · la coincidencia compara el sueldo contra el mínimo del rango (RF-34, D-057, D-133).
-- Curiel: es tu función. Solo cambia el renglón de `p_sueldo`; lo demás es igual a 20261223180000.
--
-- Antes se comparaba con el máximo, así que una vacante de "$10,000 a $30,000" le quedaba perfecta a
-- quien espera $25,000. Es la misma cuenta que `servicios/coincidencia.ts` (A): los mismos casos
-- están en su prueba y en 72_sueldo_contra_el_minimo. Las postulaciones que ya existen conservan su
-- porcentaje.

create or replace function privado.calcular_coincidencia(p_candidato_id uuid, p_vacante_id uuid)
returns smallint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.candidatos%rowtype;
  v public.vacantes%rowtype;
  grados constant text[] := array[
    'primaria', 'secundaria', 'preparatoria', 'tecnico', 'licenciatura', 'maestria', 'doctorado'
  ];
  tuyas text[];
  p_zona numeric;
  p_turno numeric;
  p_sueldo numeric;
  p_habilidades numeric;
  p_experiencia numeric;
  p_escolaridad numeric;
  pesos jsonb;
  meses numeric;
  tu_grado int;
begin
  select * into c from public.candidatos where perfil_id = p_candidato_id;
  select * into v from public.vacantes where id = p_vacante_id;
  if c.perfil_id is null or v.id is null or c.sector is distinct from v.sector then
    return 0;
  end if;

  p_zona := case
    when privado.normalizar(c.municipio) = privado.normalizar(v.municipio) then 1
    else 0.5
  end;

  p_turno := case
    when v.turno is null or v.turno = any (c.turnos) then 1
    when v.turno = 'mixto' or 'mixto' = any (c.turnos) then 0.5
    else 0
  end;

  -- Contra el mínimo del rango, que es lo que la vacante asegura (D-057). Inflar el máximo no ayuda.
  p_sueldo := case
    when v.sueldo_min is null or c.sueldo_min is null or c.sueldo_min <= v.sueldo_min then 1
    else greatest(0, 1 - (c.sueldo_min - v.sueldo_min)::numeric / v.sueldo_min / 0.5)
  end;

  -- Las habilidades y certificaciones del candidato; una cuenta si una contiene a la otra.
  select coalesce(array_agg(privado.normalizar(x)), '{}')
    into tuyas
    from (
      select unnest(c.habilidades) as x
      union all
      select nombre from public.certificaciones where candidato_id = p_candidato_id
    ) as t;
  p_habilidades := case
    when cardinality(v.habilidades) = 0 then 1
    else (
      select count(*)::numeric / cardinality(v.habilidades)
        from unnest(v.habilidades) as h
       where exists (
         select 1 from unnest(tuyas) as t
          where strpos(t, privado.normalizar(h)) > 0 or strpos(privado.normalizar(h), t) > 0
       )
    )
  end;

  -- Meses por año y mes (como A), sin contar días.
  select coalesce(sum(greatest(0,
           (extract(year from coalesce(e.fin, current_date)) - extract(year from e.inicio)) * 12
           + extract(month from coalesce(e.fin, current_date)) - extract(month from e.inicio)
         )), 0)
    into meses
    from public.experiencias e
   where e.candidato_id = p_candidato_id;
  p_experiencia := case
    when v.experiencia_min_meses = 0 then 1
    else least(1, meses / v.experiencia_min_meses)
  end;

  select max(array_position(grados, f.grado))
    into tu_grado
    from public.formaciones f
   where f.candidato_id = p_candidato_id;
  p_escolaridad := case
    when v.escolaridad_min is null then 1
    when coalesce(tu_grado, 0) >= array_position(grados, v.escolaridad_min) then 1
    else 0
  end;

  pesos := privado.pesos_coincidencia();
  return round(
    (pesos ->> 'zona')::numeric * p_zona + (pesos ->> 'turno')::numeric * p_turno
    + (pesos ->> 'sueldo')::numeric * p_sueldo + (pesos ->> 'habilidades')::numeric * p_habilidades
    + (pesos ->> 'experiencia')::numeric * p_experiencia
    + (pesos ->> 'escolaridad')::numeric * p_escolaridad
  )::smallint;
end;
$$;
