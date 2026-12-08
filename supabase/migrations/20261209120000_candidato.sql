-- Parte A · tablas del candidato: perfil de CV, experiencias, formaciones y certificaciones.
-- Ver docs/ARQUITECTURA.md (secciones 4 y 6) y docs/REQUERIMIENTOS.md (RF-10, RN-05, RN-06).
--
-- Permisos (matriz 6.1):
--   * El candidato lee y escribe solo lo suyo, y solo si su rol es candidato.
--   * El administrador con segundo factor lee todo.
--   * Las empresas todavía no leen nada de aquí. Su acceso (postulación, invitación, base de
--     talentos) llega con `puede_ver_perfil` de C y una migración aparte.
--
-- Provisional hasta que C publique los catálogos (sectores, municipios INEGI, etiquetas):
--   * `sector` es texto con los tres sectores de lanzamiento; pasa a `sector_id` con su FK.
--   * `municipio` es texto libre; pasa a `municipio_id` (INEGI) con su FK.
--   * Las habilidades se guardan como texto libre; las del catálogo irán en `candidato_etiquetas`.
-- Esos cambios se harán en dos pasos (CONTRIBUTING 8): primero la columna nueva, luego se borra la vieja.

---------------------------------------------------------------------------------------------------
-- Funciones de apoyo
---------------------------------------------------------------------------------------------------

-- Verdadero si quien pide es el candidato dueño del renglón.
create function privado.es_candidato_dueno(p_candidato_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    p_candidato_id = auth.uid() and privado.rol_actual() = 'candidato',
    false
  )
$$;

-- Arreglo sin vacíos, sin repetidos y con cada elemento entre 1 y `largo` caracteres.
create function privado.arreglo_de_textos_valido(p_valores text[], p_maximo int, p_largo int)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(p_valores), 0) <= p_maximo
     and not exists (
       select 1 from unnest(p_valores) as v
        where v is null or char_length(btrim(v)) = 0 or char_length(v) > p_largo
     )
     and coalesce(cardinality(p_valores), 0)
       = (select count(distinct lower(v)) from unnest(p_valores) as v)
$$;

---------------------------------------------------------------------------------------------------
-- candidatos: un renglón por cuenta de candidato (RF-10, pasos 1, 4 y 5).
---------------------------------------------------------------------------------------------------
create table public.candidatos (
  perfil_id uuid primary key references public.perfiles (id) on delete cascade,

  -- Paso 1 · Datos (el nombre vive en perfiles y el correo en Auth)
  celular text check (celular ~ '^[0-9]{10}$'),
  municipio text check (char_length(btrim(municipio)) between 2 and 120),
  sector text check (sector in ('salud', 'restaurantes', 'escuelas')),
  puesto_deseado text check (char_length(btrim(puesto_deseado)) between 2 and 120),
  foto_path text check (char_length(foto_path) <= 300),

  -- Paso 2 · Experiencia
  sin_experiencia boolean not null default false,

  -- Paso 4 · Puesto
  sueldo_min integer check (sueldo_min between 0 and 1000000),
  sueldo_max integer check (sueldo_max between 0 and 1000000),
  turnos text[] not null default '{}' check (
    turnos <@ array['matutino', 'vespertino', 'nocturno', 'mixto', 'fines_de_semana']::text[]
    and privado.arreglo_de_textos_valido(turnos, 5, 20)
  ),
  disponibilidad text check (disponibilidad in ('inmediata', '15_dias', '1_mes')),
  traslado_min smallint check (traslado_min in (15, 30, 45, 60)),
  habilidades text[] not null default '{}'
    check (privado.arreglo_de_textos_valido(habilidades, 20, 40)),
  idiomas text[] not null default '{}'
    check (privado.arreglo_de_textos_valido(idiomas, 6, 40)),
  resumen text check (char_length(resumen) <= 400),

  -- Paso 5 · Diseño
  diseno text not null default 'clasico' check (diseno in ('clasico', 'moderno', 'compacto')),

  -- RF-14 · visible por defecto según la recomendación de P-02 (pendiente de confirmar con Luis).
  visible boolean not null default true,

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint candidatos_sueldo_en_orden check (sueldo_min is null or sueldo_max is null or sueldo_min <= sueldo_max)
);

comment on table public.candidatos is 'Parte A. Perfil y CV del candidato. Contacto restringido (RN-06).';

create trigger candidatos_actualizado_en
before update on public.candidatos
for each row execute function privado.tocar_actualizado_en();

-- Solo una cuenta con rol candidato puede tener renglón aquí, aunque lo inserte el servidor.
create function privado.candidato_con_rol_correcto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.perfiles where id = new.perfil_id and rol = 'candidato'
  ) then
    raise exception 'La cuenta no es de candidato' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger candidatos_rol_correcto
before insert or update of perfil_id on public.candidatos
for each row execute function privado.candidato_con_rol_correcto();

alter table public.candidatos enable row level security;

revoke all on public.candidatos from anon, authenticated;
grant select on public.candidatos to authenticated;
grant insert (perfil_id) on public.candidatos to authenticated;
grant update (
  celular, municipio, sector, puesto_deseado, sin_experiencia, sueldo_min, sueldo_max, turnos,
  disponibilidad, traslado_min, habilidades, idiomas, resumen, diseno, visible
) on public.candidatos to authenticated;
-- foto_path no se edita con el token del usuario: lo escribe el servicio de almacenamiento (C).

create policy "candidatos: el dueño lee el suyo"
on public.candidatos for select to authenticated
using ((select privado.es_candidato_dueno(perfil_id)));

create policy "candidatos: admin lee todos"
on public.candidatos for select to authenticated
using ((select privado.es_admin()));

create policy "candidatos: el dueño crea el suyo"
on public.candidatos for insert to authenticated
with check ((select privado.es_candidato_dueno(perfil_id)));

create policy "candidatos: el dueño edita el suyo"
on public.candidatos for update to authenticated
using ((select privado.es_candidato_dueno(perfil_id)))
with check ((select privado.es_candidato_dueno(perfil_id)));

---------------------------------------------------------------------------------------------------
-- experiencias (RF-10, paso 2)
---------------------------------------------------------------------------------------------------
create table public.experiencias (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  puesto text not null check (char_length(btrim(puesto)) between 2 and 120),
  empresa text not null check (char_length(btrim(empresa)) between 2 and 120),
  inicio date not null check (inicio >= date '1950-01-01'),
  fin date,
  actividades text check (char_length(actividades) <= 600),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint experiencias_fechas_en_orden check (fin is null or fin >= inicio)
);

comment on table public.experiencias is 'Parte A. Puestos anteriores del candidato. fin nulo = trabajo actual.';

create index experiencias_candidato on public.experiencias (candidato_id, inicio desc);

create trigger experiencias_actualizado_en
before update on public.experiencias
for each row execute function privado.tocar_actualizado_en();

---------------------------------------------------------------------------------------------------
-- formaciones (RF-10, paso 3)
---------------------------------------------------------------------------------------------------
create table public.formaciones (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  grado text not null check (grado in (
    'primaria', 'secundaria', 'preparatoria', 'tecnico', 'licenciatura', 'maestria', 'doctorado'
  )),
  escuela text not null check (char_length(btrim(escuela)) between 2 and 160),
  carrera text check (char_length(btrim(carrera)) between 2 and 160),
  inicio smallint check (inicio between 1950 and 2100),
  fin smallint check (fin between 1950 and 2100),
  en_curso boolean not null default false,
  cedula text check (cedula ~ '^[0-9]{7,8}$'),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint formaciones_anios_en_orden check (inicio is null or fin is null or fin >= inicio)
);

comment on table public.formaciones is 'Parte A. Estudios del candidato. Años, no fechas: es lo que la gente recuerda.';

create index formaciones_candidato on public.formaciones (candidato_id);

create trigger formaciones_actualizado_en
before update on public.formaciones
for each row execute function privado.tocar_actualizado_en();

---------------------------------------------------------------------------------------------------
-- certificaciones (RF-10, paso 3). `etiqueta_id` llegará con el catálogo de C.
---------------------------------------------------------------------------------------------------
create table public.certificaciones (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 160),
  emisor text check (char_length(btrim(emisor)) between 2 and 160),
  anio smallint check (anio between 1950 and 2100),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.certificaciones is 'Parte A. Cursos y certificaciones del candidato.';

create index certificaciones_candidato on public.certificaciones (candidato_id);

create trigger certificaciones_actualizado_en
before update on public.certificaciones
for each row execute function privado.tocar_actualizado_en();

---------------------------------------------------------------------------------------------------
-- Mismo RLS y mismos permisos para las tres tablas hijas.
---------------------------------------------------------------------------------------------------
do $$
declare
  tabla text;
begin
  foreach tabla in array array['experiencias', 'formaciones', 'certificaciones'] loop
    execute format('alter table public.%I enable row level security', tabla);
    execute format('revoke all on public.%I from anon, authenticated', tabla);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tabla);

    execute format(
      'create policy "%1$s: el dueño lee las suyas" on public.%1$I for select to authenticated
         using ((select privado.es_candidato_dueno(candidato_id)))', tabla);
    execute format(
      'create policy "%1$s: admin lee todas" on public.%1$I for select to authenticated
         using ((select privado.es_admin()))', tabla);
    execute format(
      'create policy "%1$s: el dueño crea las suyas" on public.%1$I for insert to authenticated
         with check ((select privado.es_candidato_dueno(candidato_id)))', tabla);
    execute format(
      'create policy "%1$s: el dueño edita las suyas" on public.%1$I for update to authenticated
         using ((select privado.es_candidato_dueno(candidato_id)))
         with check ((select privado.es_candidato_dueno(candidato_id)))', tabla);
    execute format(
      'create policy "%1$s: el dueño borra las suyas" on public.%1$I for delete to authenticated
         using ((select privado.es_candidato_dueno(candidato_id)))', tabla);
  end loop;
end;
$$;

-- No más de 15 renglones por candidato en cada tabla hija (lo valida también el servicio).
create function privado.limite_por_candidato()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  total int;
begin
  execute format('select count(*) from public.%I where candidato_id = $1', tg_table_name)
    into total using new.candidato_id;
  if total >= 15 then
    raise exception 'Límite de renglones alcanzado' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger experiencias_limite before insert on public.experiencias
for each row execute function privado.limite_por_candidato();
create trigger formaciones_limite before insert on public.formaciones
for each row execute function privado.limite_por_candidato();
create trigger certificaciones_limite before insert on public.certificaciones
for each row execute function privado.limite_por_candidato();

-- Mismo cierre que las migraciones de C: nada de privado se ejecuta sin permiso explícito.
revoke all on all functions in schema privado from public, anon, authenticated;
grant execute on function
  privado.rol_actual(), privado.es_admin(), privado.es_candidato_dueno(uuid)
  to authenticated, service_role;
grant execute on function privado.arreglo_de_textos_valido(text[], int, int)
  to authenticated, service_role;
