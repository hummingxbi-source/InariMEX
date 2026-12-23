-- Parte C: los pesos de la coincidencia se cambian desde el panel (RF-34). Ver D-108.
-- Viven juntos en config, clave 'coincidencia.pesos', porque solo sirven si suman 100.

-- Seis enteros de 0 a 100 que suman 100.
create function privado.pesos_validos(p_pesos jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  clave text;
  peso numeric;
  suma numeric := 0;
begin
  if jsonb_typeof(p_pesos) is distinct from 'object' then
    return false;
  end if;
  foreach clave in array array['zona', 'turno', 'sueldo', 'habilidades', 'experiencia', 'escolaridad'] loop
    if jsonb_typeof(p_pesos -> clave) is distinct from 'number' then
      return false;
    end if;
    peso := (p_pesos ->> clave)::numeric;
    if peso < 0 or peso > 100 or peso <> trunc(peso) then
      return false;
    end if;
    suma := suma + peso;
  end loop;
  return suma = 100;
end;
$$;

-- Los que valen hoy. Si no se han cambiado, o alguien guardó algo inválido directo en config,
-- los de la propuesta inicial de RF-34: nunca se queda una postulación sin poder calcularse.
create function privado.pesos_coincidencia()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select c.valor from public.config c
      where c.clave = 'coincidencia.pesos' and privado.pesos_validos(c.valor)),
    '{"zona": 25, "turno": 20, "sueldo": 20, "habilidades": 20, "experiencia": 10, "escolaridad": 5}'::jsonb
  )
$$;

-- La misma función de 20261211120000; solo cambia de dónde salen los pesos.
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

  p_sueldo := case
    when v.sueldo_max is null or c.sueldo_min is null or c.sueldo_min <= v.sueldo_max then 1
    else greatest(0, 1 - (c.sueldo_min - v.sueldo_max)::numeric / v.sueldo_max / 0.5)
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

-- Para el panel y para que "Vacantes para ti" (A) use los mismos. No es un dato de nadie.
create function public.pesos_coincidencia()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select privado.pesos_coincidencia()
$$;

create function public.poner_pesos_coincidencia(
  p_zona int, p_turno int, p_sueldo int, p_habilidades int, p_experiencia int, p_escolaridad int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevos jsonb := jsonb_build_object(
    'zona', p_zona, 'turno', p_turno, 'sueldo', p_sueldo, 'habilidades', p_habilidades,
    'experiencia', p_experiencia, 'escolaridad', p_escolaridad
  );
begin
  perform privado.exigir_admin();
  if not privado.pesos_validos(nuevos) then
    raise exception 'Los pesos deben sumar 100'
      using errcode = 'check_violation', hint = 'pesos_invalidos';
  end if;
  -- Sin cambios no se toca, para que la bitácora no anote lo que no pasó.
  if privado.pesos_coincidencia() = nuevos then
    return;
  end if;
  update public.config set valor = nuevos where clave = 'coincidencia.pesos';
  if not found then
    insert into public.config (clave, valor, descripcion)
    values ('coincidencia.pesos', nuevos, 'Cuánto cuenta cada cosa en la coincidencia; suman 100 (RF-34)');
  end if;
end;
$$;

revoke all on function privado.pesos_validos(jsonb), privado.pesos_coincidencia(),
  public.pesos_coincidencia(), public.poner_pesos_coincidencia(int, int, int, int, int, int)
  from public, anon, authenticated, service_role;
grant execute on function public.pesos_coincidencia(),
  public.poner_pesos_coincidencia(int, int, int, int, int, int) to authenticated;
