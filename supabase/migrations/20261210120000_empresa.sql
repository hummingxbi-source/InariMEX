-- Parte B · empresas, sus miembros y sus vacantes.
-- Ver docs/ARQUITECTURA.md (secciones 4 y 6), docs/REQUERIMIENTOS.md (RF-02, RF-20, RF-22, RN-07,
-- RN-19, RN-20) y docs/DECISIONES.md (D-017 a D-020).
--
-- Permisos (matriz 6.1):
--   * La empresa lee y escribe solo lo suyo. "Lo suyo" sale de empresa_miembros con auth.uid():
--     nunca de un empresa_id que mande el navegador.
--   * El candidato lee las vacantes publicadas y vigentes, y el perfil de las empresas que tienen
--     al menos una. No ve borradores, vacantes en revisión ni vencidas.
--   * El administrador con segundo factor lee todo y aprueba las vacantes en revisión (RN-20).
--   * anon no lee nada: la página pública de la vacante (RF-23) la arma el Worker.
--
-- Provisional hasta que C publique los catálogos (igual que D-004 de A):
--   * `sector` es texto con los tres sectores de lanzamiento; pasa a `sector_id` con su FK.
--   * `municipio` es texto libre; pasa a `municipio_id` (INEGI) con su FK.
--   * `habilidades` es texto libre; las del catálogo irán en `vacante_etiquetas`.
--   * `ubicacion geography` llega con PostGIS y los centroides de municipios (C).
--
-- Fuera de esta migración (pendiente, ver DECISIONES): preguntas_descarte, datos fiscales (RF-47),
-- límite de vacantes por plan (RF-24) y exigir suscripción o prueba para publicar (RN-10).

---------------------------------------------------------------------------------------------------
-- Funciones de apoyo
---------------------------------------------------------------------------------------------------

-- Texto para URL: minúsculas, sin acentos y con guiones ("Enfermera general, Metepec" →
-- "enfermera-general-metepec").
create function privado.a_slug(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    btrim(
      regexp_replace(
        translate(lower(coalesce(p_texto, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou'),
        '[^a-z0-9]+', '-', 'g'
      ),
      '-'
    ),
    80
  )
$$;

---------------------------------------------------------------------------------------------------
-- empresas: el perfil público de cada empresa (RF-02).
-- No guarda RFC ni razón social: esos datos van en su propia tabla, solo para el dueño, cuando se
-- haga RF-47 (D-018). Así el candidato puede leer este renglón completo sin ver datos fiscales.
---------------------------------------------------------------------------------------------------
create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nombre_comercial text not null check (char_length(btrim(nombre_comercial)) between 2 and 120),
  tipo text not null check (tipo in ('pyme', 'cadena', 'clinica_hospital', 'escuela', 'otro')),
  sector text not null check (sector in ('salud', 'restaurantes', 'escuelas')),
  municipio text not null check (char_length(btrim(municipio)) between 2 and 120),
  descripcion text check (char_length(descripcion) <= 600),
  -- Lo marca un administrador (C). Una empresa verificada publica sin revisión (RN-20).
  verificada boolean not null default false,
  estado text not null default 'activa' check (estado in ('activa', 'suspendida')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.empresas is
  'Parte B. Perfil público de la empresa. Sin datos fiscales ni de contacto (D-018).';

create trigger empresas_actualizado_en
before update on public.empresas
for each row execute function privado.tocar_actualizado_en();

---------------------------------------------------------------------------------------------------
-- empresa_miembros: quién trabaja en cada empresa. Hoy solo el dueño; reclutadores en RF-07.
-- Puesto y celular son de la persona que registra (RF-02) y solo los ven su empresa y admin.
---------------------------------------------------------------------------------------------------
create table public.empresa_miembros (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  perfil_id uuid not null unique references public.perfiles (id) on delete cascade,
  rol text not null default 'dueno' check (rol in ('dueno', 'reclutador')),
  puesto text check (char_length(btrim(puesto)) between 2 and 120),
  celular text check (celular ~ '^[0-9]{10}$'),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (empresa_id, perfil_id)
);

comment on table public.empresa_miembros is
  'Parte B. Personas de cada empresa. perfil_id único: una cuenta, una empresa.';

create trigger empresa_miembros_actualizado_en
before update on public.empresa_miembros
for each row execute function privado.tocar_actualizado_en();

-- Solo una cuenta con rol empresa puede ser miembro, aunque lo inserte el servidor.
create function privado.miembro_con_rol_correcto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.perfiles where id = new.perfil_id and rol = 'empresa'
  ) then
    raise exception 'La cuenta no es de empresa' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger empresa_miembros_rol_correcto
before insert or update of perfil_id on public.empresa_miembros
for each row execute function privado.miembro_con_rol_correcto();

-- Quien crea la empresa queda como su dueño, en la misma transacción. El navegador no manda
-- quién es el dueño: sale de auth.uid().
create function privado.dueno_al_crear_empresa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    insert into public.empresa_miembros (empresa_id, perfil_id, rol)
    values (new.id, auth.uid(), 'dueno');
  end if;
  return new;
end;
$$;

create trigger empresas_dueno_al_crear
after insert on public.empresas
for each row execute function privado.dueno_al_crear_empresa();

---------------------------------------------------------------------------------------------------
-- vacantes (RF-20, RF-22). Sin campos de edad, sexo, estado civil ni apariencia (RN-19).
---------------------------------------------------------------------------------------------------
create table public.vacantes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,

  -- Paso 1 · Puesto
  titulo text not null check (char_length(btrim(titulo)) between 3 and 120),
  sector text not null check (sector in ('salud', 'restaurantes', 'escuelas')),
  area text check (char_length(btrim(area)) between 2 and 80),
  plazas smallint not null default 1 check (plazas between 1 and 50),
  descripcion text check (char_length(descripcion) <= 3000),

  -- Paso 2 · Condiciones. Mismo catálogo de turnos que candidatos.turnos para "Vacantes para ti".
  sueldo_min integer check (sueldo_min between 1000 and 1000000),
  sueldo_max integer check (sueldo_max between 1000 and 1000000),
  turno text check (turno in ('matutino', 'vespertino', 'nocturno', 'mixto', 'fines_de_semana')),
  horario text check (char_length(btrim(horario)) between 2 and 120),
  contrato text check (contrato in ('planta', 'temporal', 'por_proyecto', 'honorarios', 'practicas')),
  prestaciones text[] not null default '{}' check (
    prestaciones <@ array[
      'de_ley', 'superiores', 'vales', 'comedor', 'uniforme', 'transporte',
      'seguro_gastos_medicos', 'fondo_ahorro', 'capacitacion'
    ]::text[]
    and privado.arreglo_de_textos_valido(prestaciones, 9, 30)
  ),
  municipio text check (char_length(btrim(municipio)) between 2 and 120),
  direccion text check (char_length(btrim(direccion)) between 5 and 200),
  -- Si es falso, el candidato solo ve el municipio (RF-20, paso 2).
  mostrar_direccion boolean not null default false,

  -- Paso 3 · Requisitos. Nulo = sin requisito.
  escolaridad_min text check (escolaridad_min in (
    'primaria', 'secundaria', 'preparatoria', 'tecnico', 'licenciatura', 'maestria', 'doctorado'
  )),
  experiencia_min_meses smallint not null default 0
    check (experiencia_min_meses in (0, 6, 12, 24, 36, 60)),
  habilidades text[] not null default '{}'
    check (privado.arreglo_de_textos_valido(habilidades, 15, 40)),
  pide_video boolean not null default false,
  pregunta_video text check (char_length(btrim(pregunta_video)) between 5 and 200),

  -- Ciclo de vida (RF-22). Las fechas y el slug los pone la base, nunca el navegador.
  estado text not null default 'borrador' check (estado in (
    'borrador', 'en_revision', 'publicada', 'pausada', 'cerrada', 'vencida'
  )),
  enviada_a_revision_en timestamptz,
  publicada_en timestamptz,
  vence_en timestamptz,
  cerrada_en timestamptz,
  slug text unique check (slug ~ '^[a-z0-9-]{3,100}$'),

  busqueda tsvector generated always as (
    to_tsvector(
      'spanish'::regconfig,
      coalesce(titulo, '') || ' ' || coalesce(area, '') || ' ' || coalesce(descripcion, '')
    )
  ) stored,

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint vacantes_sueldo_en_orden
    check (sueldo_min is null or sueldo_max is null or sueldo_min <= sueldo_max),
  constraint vacantes_video_con_pregunta
    check (not pide_video or pregunta_video is not null),
  -- Un borrador puede estar a medias; para salir de borrador tiene que estar completa (RF-20).
  constraint vacantes_completa_fuera_de_borrador check (
    estado = 'borrador' or (
      descripcion is not null and char_length(btrim(descripcion)) >= 30
      and sueldo_min is not null and sueldo_max is not null
      and turno is not null and contrato is not null and municipio is not null
    )
  )
);

comment on table public.vacantes is
  'Parte B. Vacantes. Estado, fechas y slug los controla privado.reglas_vacante (RF-22, RN-07, RN-20).';

create index vacantes_empresa on public.vacantes (empresa_id, creado_en desc);
create index vacantes_publicadas on public.vacantes (estado, sector, vence_en);
create index vacantes_busqueda on public.vacantes using gin (busqueda);

create trigger vacantes_actualizado_en
before update on public.vacantes
for each row execute function privado.tocar_actualizado_en();

-- Reglas del ciclo de vida (RF-22). La empresa solo puede pedir estos cambios:
--   borrador → publicada (o en_revision si es la primera vacante de una empresa sin verificar, RN-20)
--   en_revision → borrador (la retira de revisión)
--   publicada ↔ pausada (reactivar solo si no ha vencido)
--   en_revision | publicada | pausada → cerrada
-- El administrador con segundo factor además aprueba (en_revision → publicada) o la regresa a borrador.
-- 'vencida' la pone la tarea programada de C con la llave de servicio, que no pasa por aquí.
create function privado.reglas_vacante()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  anterior text := case when tg_op = 'INSERT' then 'borrador' else old.estado end;
  pedido text := new.estado;
  es_usuario boolean := (select auth.uid()) is not null;
  es_admin boolean := privado.es_admin();
  primera_sin_verificar boolean;
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'Una vacante no cambia de empresa' using errcode = 'check_violation';
  end if;

  if es_usuario and anterior is distinct from pedido then
    if not (
      (anterior = 'borrador' and pedido = 'publicada')
      or (anterior = 'en_revision' and pedido = 'borrador')
      or (anterior = 'publicada' and pedido = 'pausada')
      or (anterior = 'pausada' and pedido = 'publicada')
      or (anterior in ('en_revision', 'publicada', 'pausada') and pedido = 'cerrada')
      or (es_admin and anterior = 'en_revision' and pedido = 'publicada')
    ) then
      raise exception 'No se puede pasar la vacante de % a %', anterior, pedido
        using errcode = 'check_violation';
    end if;

    if anterior = 'pausada' and pedido = 'publicada' and old.vence_en <= now() then
      raise exception 'La vacante ya venció; renuévala' using errcode = 'check_violation';
    end if;

    -- RN-20: la primera vacante de una empresa sin verificar va a revisión.
    if anterior = 'borrador' and pedido = 'publicada' and not es_admin then
      select not e.verificada and not exists (
               select 1 from public.vacantes v
                where v.empresa_id = new.empresa_id and v.publicada_en is not null
             )
        into primera_sin_verificar
        from public.empresas e
       where e.id = new.empresa_id;

      if primera_sin_verificar then
        new.estado := 'en_revision';
        new.enviada_a_revision_en := now();
      end if;
    end if;
  end if;

  -- Fechas y slug: los pone la base (aplica también a la semilla y a la llave de servicio).
  if new.estado = 'publicada' and anterior not in ('publicada', 'pausada') then
    new.publicada_en := coalesce(case when es_usuario then null else new.publicada_en end, now());
    new.vence_en := case when es_usuario then null else new.vence_en end;
  end if;
  if new.publicada_en is not null and new.vence_en is null then
    new.vence_en := new.publicada_en + interval '30 days';
  end if;
  -- El sufijo sale del final del id (aleatorio) para que dos vacantes iguales no choquen.
  if new.publicada_en is not null and new.slug is null then
    new.slug := privado.a_slug(new.titulo || ' ' || coalesce(new.municipio, ''))
      || '-' || right(replace(new.id::text, '-', ''), 6);
  end if;
  if new.estado = 'cerrada' and anterior <> 'cerrada' then
    new.cerrada_en := now();
  end if;

  return new;
end;
$$;

create trigger vacantes_reglas
before insert or update on public.vacantes
for each row execute function privado.reglas_vacante();

-- Freno contra abuso mientras C hace los límites por plan (RF-24): 100 vacantes no cerradas.
create function privado.limite_vacantes_por_empresa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.vacantes
       where empresa_id = new.empresa_id and estado not in ('cerrada', 'vencida')) >= 100 then
    raise exception 'Límite de vacantes alcanzado' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger vacantes_limite
before insert on public.vacantes
for each row execute function privado.limite_vacantes_por_empresa();

---------------------------------------------------------------------------------------------------
-- Funciones que usan las políticas (necesitan las tablas ya creadas)
---------------------------------------------------------------------------------------------------

-- Empresa de quien hace la petición (una cuenta pertenece a una sola empresa: REQUERIMIENTOS 1.5).
-- security definer para que las políticas de vacantes y empresas no se consulten en círculo.
create function privado.mi_empresa()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.empresa_miembros m
   where m.perfil_id = auth.uid()
     and privado.rol_actual() = 'empresa'
$$;

-- Verdadero si la empresa tiene al menos una vacante publicada y vigente.
create function privado.empresa_con_vacante_publicada(p_empresa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.vacantes v
     where v.empresa_id = p_empresa_id
       and v.estado = 'publicada'
       and v.vence_en > now()
  )
$$;

---------------------------------------------------------------------------------------------------
-- RLS y permisos
---------------------------------------------------------------------------------------------------
alter table public.empresas enable row level security;
alter table public.empresa_miembros enable row level security;
alter table public.vacantes enable row level security;

revoke all on public.empresas, public.empresa_miembros, public.vacantes from anon, authenticated;

-- empresas -----------------------------------------------------------------------------------------
grant select on public.empresas to authenticated;
grant insert (id, nombre_comercial, tipo, sector, municipio, descripcion) on public.empresas
  to authenticated;
-- verificada y estado son de administración (C).
grant update (nombre_comercial, tipo, sector, municipio, descripcion) on public.empresas
  to authenticated;

create policy "empresas: los miembros leen la suya"
on public.empresas for select to authenticated
using (id = (select privado.mi_empresa()));

create policy "empresas: candidatos leen las que tienen vacante publicada"
on public.empresas for select to authenticated
using (
  (select privado.rol_actual()) = 'candidato'
  and estado = 'activa'
  and privado.empresa_con_vacante_publicada(id)
);

create policy "empresas: admin lee todas"
on public.empresas for select to authenticated
using ((select privado.es_admin()));

-- Una cuenta de empresa sin empresa crea la suya (el disparador la hace dueña).
create policy "empresas: una cuenta de empresa crea la suya"
on public.empresas for insert to authenticated
with check (
  (select privado.rol_actual()) = 'empresa'
  and (select privado.mi_empresa()) is null
);

create policy "empresas: los miembros editan la suya"
on public.empresas for update to authenticated
using (id = (select privado.mi_empresa()))
with check (id = (select privado.mi_empresa()));

-- empresa_miembros ---------------------------------------------------------------------------------
-- Los renglones los crea el disparador (dueño) y, con RF-07, la invitación de reclutadores.
grant select on public.empresa_miembros to authenticated;
grant update (puesto, celular) on public.empresa_miembros to authenticated;

create policy "empresa_miembros: los de la misma empresa se leen"
on public.empresa_miembros for select to authenticated
using (empresa_id = (select privado.mi_empresa()));

create policy "empresa_miembros: admin lee todos"
on public.empresa_miembros for select to authenticated
using ((select privado.es_admin()));

create policy "empresa_miembros: cada quien edita sus datos"
on public.empresa_miembros for update to authenticated
using (perfil_id = (select auth.uid()) and empresa_id = (select privado.mi_empresa()))
with check (perfil_id = (select auth.uid()) and empresa_id = (select privado.mi_empresa()));

-- vacantes -----------------------------------------------------------------------------------------
grant select on public.vacantes to authenticated;
grant insert (
  id, empresa_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno, horario,
  contrato, prestaciones, municipio, direccion, mostrar_direccion, escolaridad_min,
  experiencia_min_meses, habilidades, pide_video, pregunta_video, estado
) on public.vacantes to authenticated;
grant update (
  titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno, horario, contrato,
  prestaciones, municipio, direccion, mostrar_direccion, escolaridad_min, experiencia_min_meses,
  habilidades, pide_video, pregunta_video, estado
) on public.vacantes to authenticated;
grant delete on public.vacantes to authenticated;

create policy "vacantes: la empresa lee las suyas"
on public.vacantes for select to authenticated
using (empresa_id = (select privado.mi_empresa()));

create policy "vacantes: candidatos leen las publicadas y vigentes"
on public.vacantes for select to authenticated
using (
  (select privado.rol_actual()) = 'candidato'
  and estado = 'publicada'
  and vence_en > now()
);

create policy "vacantes: admin lee todas"
on public.vacantes for select to authenticated
using ((select privado.es_admin()));

create policy "vacantes: la empresa crea en la suya"
on public.vacantes for insert to authenticated
with check (empresa_id = (select privado.mi_empresa()));

create policy "vacantes: la empresa edita las suyas"
on public.vacantes for update to authenticated
using (empresa_id = (select privado.mi_empresa()))
with check (empresa_id = (select privado.mi_empresa()));

create policy "vacantes: admin aprueba o regresa las que están en revisión"
on public.vacantes for update to authenticated
using ((select privado.es_admin()) and estado = 'en_revision')
with check ((select privado.es_admin()));

-- Solo se borran borradores; lo demás se cierra (queda el dato para métricas, RF-22).
create policy "vacantes: la empresa borra sus borradores"
on public.vacantes for delete to authenticated
using (empresa_id = (select privado.mi_empresa()) and estado = 'borrador');

-- Cierre: solo se tocan las funciones de esta migración, para no quitar permisos que dieron otras
-- partes (por ejemplo, privado.ruta_foto_valida de A).
revoke all on function
  privado.mi_empresa(), privado.empresa_con_vacante_publicada(uuid), privado.a_slug(text),
  privado.miembro_con_rol_correcto(), privado.dueno_al_crear_empresa(), privado.reglas_vacante(),
  privado.limite_vacantes_por_empresa()
  from public, anon, authenticated;
grant execute on function privado.mi_empresa(), privado.empresa_con_vacante_publicada(uuid)
  to authenticated, service_role;
