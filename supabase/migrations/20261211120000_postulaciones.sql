-- Parte C · postulaciones y su historial (línea de tiempo).
-- Ver docs/ARQUITECTURA.md (6.1 matriz, 6.3 estados, 6.4 funciones, 9) y docs/REQUERIMIENTOS.md
-- (RN-15, RN-16, RN-17, RN-18, RF-33, RF-34, RF-36, RF-40). Decisión D-026 en docs/DECISIONES.md.
--
-- Reglas que deja esta migración:
--   * Nadie escribe directo en `postulaciones` ni en `postulacion_eventos`: ni el navegador, ni la
--     llave de servicio. Solo dos funciones, y las dos sacan a la persona de la sesión (auth.uid()):
--       public.postularme(vacante_id)                                  → crea la postulación
--       public.cambiar_estado_postulacion(postulacion_id, estado, nota) → mueve el estado
--   * Estados (ARQUITECTURA 6.3): enviada → vista → en_revision → entrevista → contratado, paso a
--     paso; descartado desde cualquiera de los cuatro primeros; retirada solo por el candidato y
--     antes de contratado. contratado, descartado y retirada son finales.
--   * Lectura (matriz 6.1): el candidato, las suyas; la empresa, las de sus vacantes; el admin con
--     segundo factor, todas. El historial se ve igual que la postulación a la que pertenece.
--
-- Fuera de esta migración (pendiente, ver DECISIONES): aviso por correo (outbox), `puede_ver_perfil`,
-- llenar respuestas de descarte (RN-15, con `preguntas_descarte` de B) y el video (RN-16, A),
-- y la coincidencia completa de C (distancia con municipios INEGI y pesos en `config`).

---------------------------------------------------------------------------------------------------
-- postulaciones
---------------------------------------------------------------------------------------------------
create table public.postulaciones (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  vacante_id uuid not null references public.vacantes (id) on delete cascade,
  -- Copia de vacantes.empresa_id (una vacante no cambia de empresa: privado.reglas_vacante).
  -- Hace simple y rápida la regla "la empresa ve las de sus vacantes" y la bandeja de B.
  empresa_id uuid not null references public.empresas (id) on delete cascade,

  estado text not null default 'enviada' check (estado in (
    'enviada', 'vista', 'en_revision', 'entrevista', 'contratado', 'descartado', 'retirada'
  )),
  -- Porcentaje al momento de postularse (RF-34). Lo calcula la base, nunca el navegador.
  coincidencia smallint not null check (coincidencia between 0 and 100),

  -- RN-15 · Respuestas de descarte. Nulo = la vacante no tenía preguntas. Las llenará el flujo de
  -- postulación cuando exista `preguntas_descarte` (B). Forma: [{"pregunta_id": uuid, "respuesta": bool}].
  respuestas_descarte jsonb check (
    respuestas_descarte is null
    or (jsonb_typeof(respuestas_descarte) = 'array' and jsonb_array_length(respuestas_descarte) <= 5)
  ),
  -- Nulo = sin preguntas. Falso = "No cumple": no se rechaza, la empresa decide (RN-15).
  cumple_descarte boolean,
  -- RN-16 · Identificador del video en Cloudflare Stream (32 caracteres hexadecimales). Lo llena A.
  video_uid text check (video_uid ~ '^[a-f0-9]{32}$'),

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  -- RN-17: una sola postulación por candidato y vacante.
  constraint postulaciones_una_por_vacante unique (candidato_id, vacante_id)
);

comment on table public.postulaciones is
  'Parte C. Postulaciones (RN-17, RN-18). Solo se escriben con public.postularme y '
  'public.cambiar_estado_postulacion.';

-- Bandeja de B por vacante y estado; "Mis postulaciones" de A por candidato.
create index postulaciones_vacante on public.postulaciones (vacante_id, estado, creado_en desc);
create index postulaciones_empresa on public.postulaciones (empresa_id, creado_en desc);
create index postulaciones_candidato on public.postulaciones (candidato_id, creado_en desc);

create trigger postulaciones_actualizado_en
before update on public.postulaciones
for each row execute function privado.tocar_actualizado_en();

---------------------------------------------------------------------------------------------------
-- postulacion_eventos: un renglón por cada cambio de estado (RF-36, línea de tiempo).
-- de_estado nulo = la postulación se acaba de enviar. La nota la ve también el candidato: las notas
-- internas de la empresa irán en su propia tabla (RF-41).
---------------------------------------------------------------------------------------------------
create table public.postulacion_eventos (
  id bigint generated always as identity primary key,
  postulacion_id uuid not null references public.postulaciones (id) on delete cascade,
  de_estado text check (de_estado in (
    'enviada', 'vista', 'en_revision', 'entrevista', 'contratado', 'descartado', 'retirada'
  )),
  a_estado text not null check (a_estado in (
    'enviada', 'vista', 'en_revision', 'entrevista', 'contratado', 'descartado', 'retirada'
  )),
  nota text check (char_length(nota) between 1 and 500),
  actor_id uuid references auth.users (id) on delete set null,
  actor_rol public.rol_usuario,
  creado_en timestamptz not null default now()
);

comment on table public.postulacion_eventos is
  'Parte C. Historial de estados de cada postulación. Solo lo escriben las funciones de postulación.';

create index postulacion_eventos_postulacion on public.postulacion_eventos (postulacion_id, creado_en);

-- El historial no se reescribe. Sí se borra en cascada si se borra la cuenta (borrado real, 9.3).
create function privado.historial_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'El historial de la postulación no se puede modificar'
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger postulacion_eventos_sin_cambios
before update on public.postulacion_eventos
for each row execute function privado.historial_inmutable();

-- Segunda capa: aunque alguien tuviera permiso de UPDATE (por ejemplo, un permiso mal dado en el
-- futuro), el estado solo cambia dentro de cambiar_estado_postulacion, y lo demás nunca cambia.
create function privado.cuidar_postulacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.candidato_id is distinct from old.candidato_id
     or new.vacante_id is distinct from old.vacante_id
     or new.empresa_id is distinct from old.empresa_id
     or new.coincidencia is distinct from old.coincidencia
     or new.creado_en is distinct from old.creado_en then
    raise exception 'Esos datos de la postulación no se cambian'
      using errcode = 'insufficient_privilege';
  end if;

  if new.estado is distinct from old.estado
     and coalesce(current_setting('inarimex.cambiando_estado_postulacion', true), '') <> 'si' then
    raise exception 'El estado solo se cambia con cambiar_estado_postulacion'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

create trigger postulaciones_cuidar
before update on public.postulaciones
for each row execute function privado.cuidar_postulacion();

---------------------------------------------------------------------------------------------------
-- Coincidencia provisional (RF-34). Es la misma fórmula que ya usa A en "Vacantes para ti"
-- (apps/web/server/dominios/candidato/servicios/coincidencia.ts, D-024), para que el porcentaje que
-- se guarda al postularse sea el mismo que el candidato vio. Si una cambia, la otra también.
--   sector distinto → 0 (A ni la muestra en "Para ti").
--   zona 25 (mismo municipio 100 %, otro 50 %: aún no hay coordenadas), turno 20 (igual 100 %,
--   "mixto" 50 %), sueldo 20 (baja hasta 0 cuando espera 50 % más que el máximo), habilidades y
--   certificaciones 20 (proporción de las que piden), experiencia 10 (meses contra el mínimo) y
--   escolaridad 5. Sin requisito en la vacante = cumple.
-- La versión de C usará la distancia con municipios INEGI y los pesos de `config`.
-- Solo la usa postularme; no se expone a la API porque lee el CV de cualquier candidato.
---------------------------------------------------------------------------------------------------

-- Minúsculas, sin acentos y sin espacios a los lados (como `normalizar` de A).
create function privado.normalizar(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(translate(lower(p_texto), 'áéíóúüñàèìòùäëïöâêîôû', 'aeiouunaeiouaeioaeiou'))
$$;

create function privado.calcular_coincidencia(p_candidato_id uuid, p_vacante_id uuid)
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

  return round(
    25 * p_zona + 20 * p_turno + 20 * p_sueldo + 20 * p_habilidades
    + 10 * p_experiencia + 5 * p_escolaridad
  )::smallint;
end;
$$;

---------------------------------------------------------------------------------------------------
-- RLS y permisos. authenticated solo lee; anon y la llave de servicio no escriben.
---------------------------------------------------------------------------------------------------
alter table public.postulaciones enable row level security;
alter table public.postulacion_eventos enable row level security;

revoke all on public.postulaciones, public.postulacion_eventos from anon, authenticated, service_role;
grant select on public.postulaciones, public.postulacion_eventos to authenticated, service_role;

create policy "postulaciones: el candidato lee las suyas"
on public.postulaciones for select to authenticated
using ((select privado.es_candidato_dueno(candidato_id)));

create policy "postulaciones: la empresa lee las de sus vacantes"
on public.postulaciones for select to authenticated
using (empresa_id = (select privado.mi_empresa()));

create policy "postulaciones: admin lee todas"
on public.postulaciones for select to authenticated
using ((select privado.es_admin()));

-- El historial se ve si se ve la postulación (la subconsulta pasa por las políticas de arriba).
create policy "postulacion_eventos: se ven con su postulación"
on public.postulacion_eventos for select to authenticated
using (exists (select 1 from public.postulaciones p where p.id = postulacion_id));

---------------------------------------------------------------------------------------------------
-- postularme: el candidato de la sesión se postula a una vacante publicada y vigente, una vez.
-- Errores (código / pista para que A muestre el texto correcto):
--   42501 / sin_permiso            la cuenta no es de candidato
--   23514 / cv_incompleto          todavía no tiene CV
--   23514 / vacante_no_disponible  no existe, no está publicada (pausada, cerrada…) o ya venció
--   23505 / ya_postulado           ya se había postulado a esa vacante (RN-17)
---------------------------------------------------------------------------------------------------
create function public.postularme(p_vacante_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  vacante public.vacantes%rowtype;
  nueva uuid;
begin
  if yo is null or privado.rol_actual() is distinct from 'candidato' then
    raise exception 'Solo un candidato puede postularse'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  if not exists (select 1 from public.candidatos where perfil_id = yo) then
    raise exception 'Completa tu CV antes de postularte'
      using errcode = 'check_violation', hint = 'cv_incompleto';
  end if;

  -- for share: que la vacante no se cierre ni se pause a la mitad de la postulación.
  select * into vacante
    from public.vacantes
   where id = p_vacante_id
     and estado = 'publicada'
     and vence_en > now()
     for share;
  if vacante.id is null then
    raise exception 'La vacante ya no recibe postulaciones'
      using errcode = 'check_violation', hint = 'vacante_no_disponible';
  end if;

  begin
    insert into public.postulaciones (candidato_id, vacante_id, empresa_id, coincidencia)
    values (yo, vacante.id, vacante.empresa_id, privado.calcular_coincidencia(yo, vacante.id))
    returning id into nueva;
  exception when unique_violation then
    raise exception 'Ya te postulaste a esta vacante'
      using errcode = 'unique_violation', hint = 'ya_postulado';
  end;

  insert into public.postulacion_eventos (postulacion_id, de_estado, a_estado, actor_id, actor_rol)
  values (nueva, null, 'enviada', yo, 'candidato');

  return nueva;
end;
$$;

comment on function public.postularme(uuid) is
  'Parte C. Postula al candidato de la sesión. Errores con pista: sin_permiso, cv_incompleto, '
  'vacante_no_disponible, ya_postulado.';

---------------------------------------------------------------------------------------------------
-- cambiar_estado_postulacion (ARQUITECTURA 6.4): valida quién y la transición, cambia el estado,
-- deja el evento y la bitácora (RF-83). El aviso por correo queda pendiente (outbox).
-- Errores (código / pista):
--   42501 / sin_permiso            no hay sesión, no es su postulación, o pide algo que su rol no puede
--   23514 / transicion_invalida    el estado no existe o no se puede llegar a él desde el actual
--   22001 / nota_larga             la nota pasa de 500 caracteres
-- "No es tuya" y "no existe" dan el mismo error para no revelar qué ids existen.
---------------------------------------------------------------------------------------------------
create function public.cambiar_estado_postulacion(
  p_postulacion_id uuid,
  p_nuevo_estado text,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  mi_rol public.rol_usuario := privado.rol_actual();
  p public.postulaciones%rowtype;
  como text;
  nota text := nullif(btrim(p_nota), '');
  permitida boolean;
begin
  if yo is null then
    raise exception 'No tienes permiso para cambiar esta postulación'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  select * into p from public.postulaciones where id = p_postulacion_id for update;

  como := case
    when p.id is null then null
    when mi_rol = 'candidato' and p.candidato_id = yo then 'candidato'
    when mi_rol = 'empresa' and p.empresa_id = privado.mi_empresa() then 'empresa'
    when privado.es_admin() then 'admin'
  end;
  if como is null then
    raise exception 'No tienes permiso para cambiar esta postulación'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  if nota is not null and char_length(nota) > 500 then
    raise exception 'La nota puede tener hasta 500 caracteres'
      using errcode = 'string_data_right_truncation', hint = 'nota_larga';
  end if;

  -- Quién puede pedir qué: el candidato solo retira; la empresa y el admin mueven el embudo.
  if (como = 'candidato') <> (p_nuevo_estado = 'retirada') then
    raise exception 'No tienes permiso para pasar la postulación a %', p_nuevo_estado
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  permitida := case p_nuevo_estado
    when 'vista' then p.estado = 'enviada'
    when 'en_revision' then p.estado = 'vista'
    when 'entrevista' then p.estado = 'en_revision'
    when 'contratado' then p.estado = 'entrevista'
    when 'descartado' then p.estado in ('enviada', 'vista', 'en_revision', 'entrevista')
    when 'retirada' then p.estado in ('enviada', 'vista', 'en_revision', 'entrevista')
    else false
  end;
  if not permitida then
    raise exception 'No se puede pasar la postulación de % a %', p.estado, p_nuevo_estado
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  perform set_config('inarimex.cambiando_estado_postulacion', 'si', true);
  update public.postulaciones set estado = p_nuevo_estado where id = p.id;
  perform set_config('inarimex.cambiando_estado_postulacion', '', true);

  insert into public.postulacion_eventos (postulacion_id, de_estado, a_estado, nota, actor_id, actor_rol)
  values (p.id, p.estado, p_nuevo_estado, nota, yo, mi_rol);

  -- Sin la nota: puede traer datos personales (RNF-38).
  perform privado.registrar_auditoria(
    'postulacion.cambiar_estado',
    'postulacion',
    p.id::text,
    jsonb_build_object('de', p.estado, 'a', p_nuevo_estado)
  );
end;
$$;

comment on function public.cambiar_estado_postulacion(uuid, text, text) is
  'Parte C. Único camino para cambiar el estado de una postulación (ARQUITECTURA 6.3 y 6.4).';

---------------------------------------------------------------------------------------------------
-- Cierre: solo las funciones de esta migración (no `revoke all on all functions in schema privado`,
-- que le quitaría a A el permiso de privado.ruta_foto_valida; ver el pedido sobre #26).
-- Las dos de public se exponen solo a usuarios con sesión; anon y la llave de servicio no las usan
-- (sin sesión las dos fallan de todos modos).
---------------------------------------------------------------------------------------------------
revoke all on function
  privado.historial_inmutable(), privado.cuidar_postulacion(), privado.normalizar(text),
  privado.calcular_coincidencia(uuid, uuid)
  from public, anon, authenticated, service_role;

revoke all on function
  public.postularme(uuid), public.cambiar_estado_postulacion(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.postularme(uuid), public.cambiar_estado_postulacion(uuid, text, text)
  to authenticated;
