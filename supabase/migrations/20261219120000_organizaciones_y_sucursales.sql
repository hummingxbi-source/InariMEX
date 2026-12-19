-- Parte B · Fase 0: organizaciones, sucursales, RFC y los tres semáforos de la empresa.
-- Ver docs/EMPRESA-CIERRE.md (secciones 3 y 11), docs/PEDIDOS-DE-B-PARA-A-Y-C.md (2.1) y D-061.
--
-- Una organización ("Hospital Jardín") tiene una o más `sucursales` y toda vacante sale de una. Quien tiene un solo local no se entera: la base crea su primera sucursal.
--
-- Semáforos (manda el más restrictivo):
--   * Verificación  organizaciones.estado_verificacion
--   * Plan          organizacion_plan.estado          (aparte: el candidato no debe leerlo)
--   * Seguridad     organizaciones, sucursales y vacantes .estado_seguridad
--
-- Los números (días de gracia, topes, salario mínimo) salen de `config` si existe la clave; si no,
-- del valor inicial escrito en la función que lo usa.

---------------------------------------------------------------------------------------------------
-- Ajustes: config es solo para admin, así que las funciones lo leen por aquí.
---------------------------------------------------------------------------------------------------
create function privado.ajuste_numero(p_clave text, p_inicial numeric)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (c.valor #>> '{}')::numeric
       from public.config c
      where c.clave = p_clave and jsonb_typeof(c.valor) = 'number'),
    p_inicial
  )
$$;

---------------------------------------------------------------------------------------------------
-- organizaciones
---------------------------------------------------------------------------------------------------
alter table public.organizaciones
  drop column estado,
  add column estado_verificacion text not null default 'sin_datos' check (estado_verificacion in (
    'sin_datos', 'en_revision', 'correccion_pedida', 'rechazada', 'verificada'
  )),
  add column estado_seguridad text not null default 'normal' check (estado_seguridad in (
    'normal', 'pausada', 'suspendida', 'cierre_solicitado'
  )),
  add column cierre_solicitado_en timestamptz,
  -- El dueño confirma una vez al año que sus datos siguen igual (EMPRESA-CIERRE 2.3).
  add column datos_confirmados_en timestamptz;

update public.organizaciones set estado_verificacion = 'verificada' where verificada;
alter table public.organizaciones drop column verificada;

comment on table public.organizaciones is
  'Parte B. La organización (D-045, D-061). Sin datos fiscales, de contacto ni de plan: el '
  'candidato puede leer este renglón.';
comment on column public.organizaciones.estado_verificacion is
  'Lo mueven enviar_a_verificacion y resolver_verificacion.';

create function privado.estados_organizacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.estado_verificacion is distinct from old.estado_verificacion
     and (old.estado_verificacion, new.estado_verificacion) not in (
       ('sin_datos', 'en_revision'),
       ('en_revision', 'verificada'),
       ('en_revision', 'correccion_pedida'),
       ('en_revision', 'rechazada'),
       ('correccion_pedida', 'en_revision'),
       ('rechazada', 'en_revision')
     ) then
    raise exception 'La verificación no pasa de % a %', old.estado_verificacion, new.estado_verificacion
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  if new.estado_seguridad is distinct from old.estado_seguridad
     and (old.estado_seguridad, new.estado_seguridad) not in (
       ('normal', 'pausada'), ('normal', 'suspendida'), ('normal', 'cierre_solicitado'),
       ('pausada', 'normal'), ('pausada', 'suspendida'), ('pausada', 'cierre_solicitado'),
       ('suspendida', 'normal'),
       ('cierre_solicitado', 'normal'), ('cierre_solicitado', 'suspendida')
     ) then
    raise exception 'La seguridad no pasa de % a %', old.estado_seguridad, new.estado_seguridad
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  return new;
end;
$$;

create trigger organizaciones_estados
before update on public.organizaciones
for each row execute function privado.estados_organizacion();

---------------------------------------------------------------------------------------------------
-- organizacion_rfc: datos fiscales. Solo el dueño y el administrador.
---------------------------------------------------------------------------------------------------
create table public.organizacion_rfc (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  rfc text not null check (rfc ~ '^[A-ZÑ&]{3,4}[0-9]{2}(0[1-9]|1[0-2])(0[1-9]|[12][0-9]|3[01])[A-Z0-9]{3}$'),
  razon_social text not null check (char_length(btrim(razon_social)) between 2 and 200),
  cp_fiscal text not null check (cp_fiscal ~ '^[0-9]{5}$'),
  -- 12 caracteres = persona moral, 13 = persona física.
  tipo_persona text generated always as (
    case when char_length(rfc) = 12 then 'moral' else 'fisica' end
  ) stored,
  -- La de una persona física se borra al terminar la revisión (EMPRESA-CIERRE, decisión 16).
  constancia_path text check (constancia_path like organizacion_id::text || '/%' and char_length(constancia_path) <= 200),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'verificado', 'rechazado')),
  verificado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (organizacion_id, id)
);

comment on table public.organizacion_rfc is
  'Parte B. RFC de la organización (uno o varios). Privado: dueño y administrador.';

-- Un RFC sirve para una sola organización. El rechazado se libera: el RFC viene en cualquier
-- factura, y si no, quien lo use sin ser el dueño dejaría fuera a la empresa real.
create unique index organizacion_rfc_unico on public.organizacion_rfc (rfc) where estado <> 'rechazado';
create index organizacion_rfc_empresa on public.organizacion_rfc (organizacion_id);

create trigger organizacion_rfc_actualizado_en
before update on public.organizacion_rfc
for each row execute function privado.tocar_actualizado_en();

-- Un RFC ya revisado no se edita: se agrega otro y se revisa.
create function privado.cuidar_rfc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.estado = 'verificado' and (
    new.rfc is distinct from old.rfc
    or new.razon_social is distinct from old.razon_social
    or new.organizacion_id is distinct from old.organizacion_id
  ) then
    raise exception 'Un RFC verificado no se edita; agrega otro'
      using errcode = 'check_violation', hint = 'rfc_verificado';
  end if;
  -- Corregir uno rechazado lo regresa a la cola.
  if old.estado = 'rechazado' and new.estado = 'rechazado' and new.rfc is distinct from old.rfc then
    new.estado := 'pendiente';
  end if;
  return new;
end;
$$;

create trigger organizacion_rfc_cuidar
before update on public.organizacion_rfc
for each row execute function privado.cuidar_rfc();

---------------------------------------------------------------------------------------------------
-- sucursales
---------------------------------------------------------------------------------------------------
create table public.sucursales (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  -- "Neza". Nulo mientras la organización tiene un solo local.
  nombre_corto text check (char_length(btrim(nombre_corto)) between 2 and 60),
  -- "Señor Frog's", de Grupo Anderson's: cuando la sucursal no se llama como la organización.
  nombre_propio text check (char_length(btrim(nombre_propio)) between 2 and 120),
  domicilio text check (char_length(btrim(domicilio)) between 5 and 200),
  municipio text check (char_length(btrim(municipio)) between 2 and 120),
  -- Solo Ciudad de México (01 a 16) y Estado de México (50 a 57).
  cp text check (cp ~ '^(0[1-9]|1[0-6]|5[0-7])[0-9]{3}$'),
  -- Punto confirmado en el mapa. Pasa a geography cuando C active PostGIS (RF-108).
  latitud numeric(9, 6) check (latitud between 18 and 21),
  longitud numeric(9, 6) check (longitud between -101 and -98),
  rfc_id uuid,
  estado text not null default 'activa' check (estado in ('activa', 'cerrada')),
  estado_verificacion text not null default 'pendiente'
    check (estado_verificacion in ('pendiente', 'verificada', 'rechazada')),
  estado_seguridad text not null default 'normal' check (estado_seguridad in ('normal', 'pausada')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (organizacion_id, id),
  foreign key (organizacion_id, rfc_id) references public.organizacion_rfc (organizacion_id, id)
);

comment on table public.sucursales is
  'Parte B. Locales de la organización (RF-103). El domicilio exacto lo ve el candidato.';

create unique index sucursales_nombre on public.sucursales
  (organizacion_id, lower(btrim(coalesce(nombre_corto, '')))) where estado = 'activa';

create trigger sucursales_actualizado_en
before update on public.sucursales
for each row execute function privado.tocar_actualizado_en();

-- El domicilio ya revisado no se cambia directo (RF-98): la empresa lo propone y Luis lo aprueba.
create function privado.cuidar_sucursal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organizacion_id is distinct from old.organizacion_id then
    raise exception 'Una sucursal no cambia de organización' using errcode = 'check_violation';
  end if;
  if (select auth.uid()) is not null and not privado.es_admin()
     and old.estado_verificacion = 'verificada' and (
       new.domicilio is distinct from old.domicilio or new.municipio is distinct from old.municipio
       or new.cp is distinct from old.cp or new.latitud is distinct from old.latitud
       or new.longitud is distinct from old.longitud or new.rfc_id is distinct from old.rfc_id
     ) then
    raise exception 'El domicilio ya está verificado; pide el cambio'
      using errcode = 'check_violation', hint = 'domicilio_verificado';
  end if;
  -- Corregir un domicilio rechazado lo regresa a la cola.
  if old.estado_verificacion = 'rechazada' and new.estado_verificacion = 'rechazada'
     and new.domicilio is distinct from old.domicilio then
    new.estado_verificacion := 'pendiente';
  end if;
  return new;
end;
$$;

create trigger sucursales_cuidar
before update on public.sucursales
for each row execute function privado.cuidar_sucursal();

---------------------------------------------------------------------------------------------------
-- Equipo: dueño, encargado y reclutador (opcional). Qué sucursales atiende cada quien.
---------------------------------------------------------------------------------------------------
alter table public.miembros
  drop constraint miembros_rol_check,
  add constraint miembros_rol_check check (rol in ('dueno', 'encargado', 'reclutador'));

create table public.miembro_sucursales (
  organizacion_id uuid not null,
  perfil_id uuid not null,
  sucursal_id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (perfil_id, sucursal_id),
  -- Las dos llaves llevan organizacion_id: nadie atiende una sucursal de otra organización.
  foreign key (organizacion_id, perfil_id)
    references public.miembros (organizacion_id, perfil_id) on delete cascade,
  foreign key (organizacion_id, sucursal_id)
    references public.sucursales (organizacion_id, id) on delete cascade
);

create index miembro_sucursales_sucursal on public.miembro_sucursales (sucursal_id);
comment on table public.miembro_sucursales is
  'Parte B. Sucursales de encargados y reclutadores. El dueño las ve todas y no necesita renglón.';

---------------------------------------------------------------------------------------------------
-- organizacion_plan: el semáforo del plan. Los pagos y las suscripciones son de C: C mueve este estado
-- con la llave de servicio cuando la pasarela confirma. Nunca a mano.
---------------------------------------------------------------------------------------------------
create table public.organizacion_plan (
  organizacion_id uuid primary key references public.organizaciones (id) on delete cascade,
  estado text not null default 'sin_plan' check (estado in (
    'sin_plan', 'prueba', 'activo', 'pago_pendiente', 'vencido', 'en_disputa'
  )),
  desde timestamptz not null default now(),
  -- Fin de la prueba o del periodo pagado. Nulo = lo controla la pasarela.
  vence_en timestamptz,
  -- Una sola prueba por organización (RN-11).
  prueba_usada_en timestamptz,
  gracias timestamptz[] not null default '{}'
);

comment on table public.organizacion_plan is
  'Parte B (estado) y C (lo mueve al confirmar pagos). Sin montos ni datos de tarjeta.';

create function privado.estados_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  gracias_del_anio int;
begin
  if new.estado is not distinct from old.estado then
    return new;
  end if;

  if (old.estado, new.estado) not in (
    ('sin_plan', 'prueba'), ('sin_plan', 'activo'),
    ('prueba', 'activo'), ('prueba', 'vencido'),
    ('activo', 'pago_pendiente'), ('activo', 'vencido'), ('activo', 'en_disputa'),
    ('pago_pendiente', 'activo'), ('pago_pendiente', 'vencido'), ('pago_pendiente', 'en_disputa'),
    ('vencido', 'activo'), ('vencido', 'en_disputa'),
    ('en_disputa', 'activo'), ('en_disputa', 'vencido')
  ) then
    raise exception 'El plan no pasa de % a %', old.estado, new.estado
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  -- No se cobra ni se activa la prueba antes de verificar (EMPRESA-CIERRE 3.1).
  if old.estado = 'sin_plan' and not exists (
    select 1 from public.organizaciones e where e.id = new.organizacion_id and e.estado_verificacion = 'verificada'
  ) then
    raise exception 'La empresa todavía no está verificada'
      using errcode = 'check_violation', hint = 'empresa_sin_verificar';
  end if;

  if new.estado = 'prueba' then
    if old.prueba_usada_en is not null then
      raise exception 'La prueba ya se usó' using errcode = 'check_violation', hint = 'prueba_usada';
    end if;
    new.prueba_usada_en := now();
  end if;

  new.desde := now();

  -- 5 días de gracia y máximo 2 al año; a la tercera pasa directo a vencido.
  if new.estado = 'pago_pendiente' then
    select count(*) into gracias_del_anio
      from unnest(old.gracias) as g where g > now() - interval '1 year';
    if gracias_del_anio >= privado.ajuste_numero('plan.gracias_por_anio', 2) then
      new.estado := 'vencido';
      new.vence_en := null;
    else
      new.gracias := old.gracias || now();
      new.vence_en := now() + privado.ajuste_numero('plan.dias_de_gracia', 5) * interval '1 day';
    end if;
  end if;
  return new;
end;
$$;

create trigger organizacion_plan_estados
before update on public.organizacion_plan
for each row execute function privado.estados_plan();

-- El estado que vale hoy, aunque la tarea programada de C no haya corrido: una prueba o una gracia
-- que ya terminó cuenta como vencida desde ese momento.
create function privado.plan_de(p_organizacion_id uuid)
returns table (estado text, desde timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when v.vencido then 'vencido' else p.estado end,
    case when v.vencido then p.vence_en else p.desde end
  from public.organizacion_plan p
  cross join lateral (
    select p.estado in ('prueba', 'pago_pendiente') and coalesce(p.vence_en <= now(), false) as vencido
  ) v
  where p.organizacion_id = p_organizacion_id
$$;

-- Al crear la organización nacen su primera sucursal y su plan.
create function privado.completar_organizacion_nueva()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sucursales (organizacion_id, municipio, estado_verificacion)
  values (new.id, new.municipio, case when new.estado_verificacion = 'verificada' then 'verificada' else 'pendiente' end);
  insert into public.organizacion_plan (organizacion_id) values (new.id);
  return new;
end;
$$;

-- Para las empresas que ya existieran en una base local.
insert into public.sucursales (organizacion_id, municipio, estado_verificacion)
select id, municipio, case when estado_verificacion = 'verificada' then 'verificada' else 'pendiente' end from public.organizaciones;
insert into public.organizacion_plan (organizacion_id) select id from public.organizaciones;

create trigger organizaciones_completar
after insert on public.organizaciones
for each row execute function privado.completar_organizacion_nueva();

---------------------------------------------------------------------------------------------------
-- vacantes: salen de una sucursal.
---------------------------------------------------------------------------------------------------
alter table public.vacantes
  add column sucursal_id uuid,
  add column jornada text not null default 'tiempo_completo'
    check (jornada in ('tiempo_completo', 'medio_tiempo', 'por_horas')),
  add column horas_semana smallint check (horas_semana between 1 and 72),
  -- Propinas, guardias, pago por hora clase… (VACANTES-POR-SECTOR). El catálogo de campos vive en
  -- el panel (RF-55) y Zod valida cada uno; aquí solo se cuida la forma.
  add column campos_sector jsonb not null default '{}'::jsonb
    check (jsonb_typeof(campos_sector) = 'object' and pg_column_size(campos_sector) <= 4000),
  add column fecha_inicio date,
  add column accesibilidad text[] not null default '{}'
    check (privado.arreglo_de_textos_valido(accesibilidad, 10, 40)),
  -- Pausa por reporte: aparte de `estado`, para que la empresa no pueda reactivarla.
  add column estado_seguridad text not null default 'normal' check (estado_seguridad in ('normal', 'pausada')),
  -- Desde cuándo está oculta por seguridad (ella, su sucursal o su organización). Al reactivar se le
  -- devuelven esos días.
  add column oculta_desde timestamptz,
  drop constraint vacantes_contrato_check,
  add constraint vacantes_contrato_check
    check (contrato in ('planta', 'temporal', 'por_proyecto', 'honorarios')),
  drop constraint vacantes_plazas_check,
  add constraint vacantes_plazas_check check (plazas between 1 and 500);

update public.vacantes v set sucursal_id = s.id from public.sucursales s where s.organizacion_id = v.organizacion_id;

alter table public.vacantes
  alter column sucursal_id set not null,
  add constraint vacantes_sucursal_fkey
    foreign key (organizacion_id, sucursal_id) references public.sucursales (organizacion_id, id);

create index vacantes_sucursal on public.vacantes (sucursal_id, creado_en desc);

---------------------------------------------------------------------------------------------------
-- Funciones que usan las políticas
---------------------------------------------------------------------------------------------------

-- Rol dentro de su organización: dueno, encargado o reclutador.
create function privado.mi_rol_en_organizacion()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.rol from public.miembros m
   where m.perfil_id = auth.uid() and privado.rol_actual() = 'empresa'
$$;

-- Sucursales de quien pide: el dueño, todas; encargado y reclutador, las suyas. Sirve para ver lo
-- propio de la empresa (sus vacantes, el motivo de una pausa).
create function privado.mis_sucursales()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
    from public.miembros m
    join public.sucursales s on s.organizacion_id = m.organizacion_id
   where m.perfil_id = auth.uid()
     and privado.rol_actual() = 'empresa'
     and (m.rol = 'dueno' or exists (
       select 1 from public.miembro_sucursales ms
        where ms.perfil_id = m.perfil_id and ms.sucursal_id = s.id
     ))
$$;

-- Las mismas, sin las pausadas ni las de una organización pausada, suspendida o en cierre. Es la
-- que se usa para todo lo que tenga datos de candidatos y para cambiar vacantes.
create function privado.mis_sucursales_activas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
    from public.sucursales s
    join public.organizaciones e on e.id = s.organizacion_id
   where s.id in (select privado.mis_sucursales())
     and s.estado_seguridad = 'normal'
     and e.estado_seguridad = 'normal'
$$;

-- Sucursales cuyas vacantes no debe ver un candidato: pausadas, cerradas o con el plan vencido.
create function privado.sucursales_ocultas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
    from public.sucursales s
    join public.organizaciones e on e.id = s.organizacion_id
   where s.estado <> 'activa'
      or s.estado_seguridad <> 'normal'
      or e.estado_seguridad <> 'normal'
      or (select p.estado from privado.plan_de(e.id) p) in ('vencido', 'en_disputa')
$$;

create function privado.organizacion_con_vacante_publicada(p_organizacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.vacantes v
     where v.organizacion_id = p_organizacion_id
       and v.estado = 'publicada'
       and v.estado_seguridad = 'normal'
       and v.vence_en > now()
       and v.sucursal_id not in (select privado.sucursales_ocultas())
  )
$$;

create function privado.sucursal_con_vacante_publicada(p_sucursal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.vacantes v
     where v.sucursal_id = p_sucursal_id
       and v.estado = 'publicada'
       and v.estado_seguridad = 'normal'
       and v.vence_en > now()
       and v.sucursal_id not in (select privado.sucursales_ocultas())
  )
$$;

---------------------------------------------------------------------------------------------------
-- Vacante nueva sin sucursal: si la organización tiene una sola (o la persona atiende una sola), va
-- ahí. Con varias hay que elegir. También toma de ella el municipio.
---------------------------------------------------------------------------------------------------
create function privado.vacante_a_sucursal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  posibles uuid[];
begin
  if new.sucursal_id is null then
    select array_agg(s.id) into posibles
      from public.sucursales s
     where s.organizacion_id = new.organizacion_id and s.estado = 'activa';
    -- Con varias, la de quien solo atiende una. Que la sucursal sea suya lo revisa RLS.
    if cardinality(posibles) > 1 and privado.rol_actual() = 'empresa' then
      select array_agg(x) into posibles
        from unnest(posibles) as x where x in (select privado.mis_sucursales());
    end if;
    if posibles is null then
      raise exception 'No puedes crear vacantes ahí' using errcode = 'insufficient_privilege';
    end if;
    if cardinality(posibles) > 1 then
      raise exception 'Elige la sucursal de la vacante'
        using errcode = 'check_violation', hint = 'falta_sucursal';
    end if;
    new.sucursal_id := posibles[1];
  end if;
  if new.municipio is null then
    select s.municipio into new.municipio from public.sucursales s where s.id = new.sucursal_id;
  end if;
  return new;
end;
$$;

-- Corre antes que vacantes_limite y vacantes_reglas (orden alfabético).
create trigger vacantes_a_sucursal
before insert on public.vacantes
for each row execute function privado.vacante_a_sucursal();

---------------------------------------------------------------------------------------------------
-- Reglas de la vacante. Sustituye la versión de 20261210120000: RN-27 (nadie publica sin estar
-- verificado) reemplaza a RN-20 (solo se revisaba la primera).
-- Errores al publicar (23514), con pista para que la pantalla diga qué falta:
--   empresa_sin_verificar · sucursal_sin_verificar · sin_plan · empresa_pausada ·
--   sueldo_debajo_del_minimo · faltan_prestaciones
---------------------------------------------------------------------------------------------------
create or replace function privado.reglas_vacante()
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
  plan_hoy text;
  sueldo_minimo numeric;
begin
  if tg_op = 'UPDATE' then
    if new.organizacion_id is distinct from old.organizacion_id then
      raise exception 'Una vacante no cambia de empresa' using errcode = 'check_violation';
    end if;
    if new.sucursal_id is distinct from old.sucursal_id and old.estado <> 'borrador' then
      raise exception 'Solo un borrador cambia de sucursal' using errcode = 'check_violation';
    end if;
  end if;

  if es_usuario and anterior is distinct from pedido then
    -- El reclutador prepara borradores; publicar, pausar y cerrar es del dueño o el encargado.
    if privado.mi_rol_en_organizacion() = 'reclutador' then
      raise exception 'Tu rol no puede cambiar el estado de la vacante'
        using errcode = 'insufficient_privilege', hint = 'sin_permiso';
    end if;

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

    if pedido = 'publicada' and not es_admin then
      if not exists (select 1 from public.organizaciones e where e.id = new.organizacion_id and e.estado_verificacion = 'verificada') then
        raise exception 'La empresa todavía no está verificada'
          using errcode = 'check_violation', hint = 'empresa_sin_verificar';
      end if;
      if new.sucursal_id not in (select privado.mis_sucursales_activas()) then
        raise exception 'La empresa o la sucursal está en pausa'
          using errcode = 'check_violation', hint = 'empresa_pausada';
      end if;
      if not exists (
        select 1 from public.sucursales s
         where s.id = new.sucursal_id and s.estado = 'activa' and s.estado_verificacion = 'verificada'
      ) then
        raise exception 'El domicilio de la sucursal todavía no está verificado'
          using errcode = 'check_violation', hint = 'sucursal_sin_verificar';
      end if;
      select p.estado into plan_hoy from privado.plan_de(new.organizacion_id) p;
      -- En los días de gracia no se publican nuevas, pero sí se reactiva una pausada.
      if plan_hoy not in ('prueba', 'activo')
         and not (plan_hoy = 'pago_pendiente' and anterior = 'pausada') then
        raise exception 'La empresa no tiene un plan activo'
          using errcode = 'check_violation', hint = 'sin_plan';
      end if;
      if cardinality(new.prestaciones) = 0 and new.contrato is distinct from 'honorarios' then
        raise exception 'Elige al menos las prestaciones de ley'
          using errcode = 'check_violation', hint = 'faltan_prestaciones';
      end if;
      -- Más de 50 plazas: se permite, con revisión de Luis.
      if anterior = 'borrador' and new.plazas > 50 then
        new.estado := 'en_revision';
        new.enviada_a_revision_en := now();
      end if;
    end if;
  end if;

  -- RF-106: nadie anuncia tiempo completo debajo del salario mínimo. Se revisa al publicar y al
  -- cambiar el sueldo de una que ya salió.
  if es_usuario and new.estado in ('publicada', 'en_revision') and new.jornada = 'tiempo_completo'
     and (tg_op = 'INSERT' or new.estado is distinct from old.estado
          or new.sueldo_min is distinct from old.sueldo_min or new.jornada is distinct from old.jornada) then
    sueldo_minimo := privado.ajuste_numero('vacantes.salario_minimo_mensual', 10588.65);
    if new.sueldo_min < sueldo_minimo then
      raise exception 'El sueldo está debajo del salario mínimo (%)', sueldo_minimo
        using errcode = 'check_violation', hint = 'sueldo_debajo_del_minimo';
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

---------------------------------------------------------------------------------------------------
-- RLS y permisos
---------------------------------------------------------------------------------------------------
alter table public.organizacion_rfc enable row level security;
alter table public.sucursales enable row level security;
alter table public.miembro_sucursales enable row level security;
alter table public.organizacion_plan enable row level security;

revoke all on public.organizacion_rfc, public.sucursales, public.miembro_sucursales, public.organizacion_plan
  from anon, authenticated;

-- organizaciones -----------------------------------------------------------------------------------------
create policy "organizaciones: candidatos leen las que tienen vacante publicada"
on public.organizaciones for select to authenticated
using (
  (select privado.rol_actual()) = 'candidato'
  and estado_seguridad = 'normal'
  and privado.organizacion_con_vacante_publicada(id)
);

drop policy "organizaciones: los miembros editan la suya" on public.organizaciones;
create policy "organizaciones: el dueño edita la suya"
on public.organizaciones for update to authenticated
using (id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno')
with check (id = (select privado.mi_organizacion()));

-- organizacion_rfc --------------------------------------------------------------------------------------
grant select on public.organizacion_rfc to authenticated;
grant insert (id, organizacion_id, rfc, razon_social, cp_fiscal, constancia_path) on public.organizacion_rfc
  to authenticated;
grant update (rfc, razon_social, cp_fiscal, constancia_path) on public.organizacion_rfc to authenticated;

create policy "organizacion_rfc: el dueño lee los suyos"
on public.organizacion_rfc for select to authenticated
using (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno');

create policy "organizacion_rfc: admin lee todos"
on public.organizacion_rfc for select to authenticated
using ((select privado.es_admin()));

create policy "organizacion_rfc: el dueño agrega"
on public.organizacion_rfc for insert to authenticated
with check (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno');

create policy "organizacion_rfc: el dueño corrige"
on public.organizacion_rfc for update to authenticated
using (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno')
with check (organizacion_id = (select privado.mi_organizacion()));

-- sucursales ---------------------------------------------------------------------------------------
grant select on public.sucursales to authenticated;
grant insert (
  id, organizacion_id, nombre_corto, nombre_propio, domicilio, municipio, cp, latitud, longitud, rfc_id
) on public.sucursales to authenticated;
grant update (
  nombre_corto, nombre_propio, domicilio, municipio, cp, latitud, longitud, rfc_id
) on public.sucursales to authenticated;

create policy "sucursales: el equipo lee las suyas"
on public.sucursales for select to authenticated
using (id in (select privado.mis_sucursales()));

create policy "sucursales: candidatos leen las que tienen vacante publicada"
on public.sucursales for select to authenticated
using (
  (select privado.rol_actual()) = 'candidato' and privado.sucursal_con_vacante_publicada(id)
);

create policy "sucursales: admin lee todas"
on public.sucursales for select to authenticated
using ((select privado.es_admin()));

create policy "sucursales: el dueño agrega"
on public.sucursales for insert to authenticated
with check (
  organizacion_id = (select privado.mi_organizacion())
  and (select privado.mi_rol_en_organizacion()) = 'dueno'
  and nombre_corto is not null
);

create policy "sucursales: el dueño edita"
on public.sucursales for update to authenticated
using (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno')
with check (organizacion_id = (select privado.mi_organizacion()));

-- miembro_sucursales y miembros ------------------------------------------------------------
grant select on public.miembro_sucursales to authenticated;

create policy "miembro_sucursales: el equipo lee las de sus sucursales"
on public.miembro_sucursales for select to authenticated
using (sucursal_id in (select privado.mis_sucursales()));

create policy "miembro_sucursales: admin lee todas"
on public.miembro_sucursales for select to authenticated
using ((select privado.es_admin()));

-- Antes cualquier miembro veía a todo el equipo, con celular. Ahora el dueño ve a todos; los demás,
-- su renglón y el de quienes comparten sucursal.
drop policy "miembros: los de la misma empresa se leen" on public.miembros;
create policy "miembros: el dueño ve a su equipo y cada quien a los de su sucursal"
on public.miembros for select to authenticated
using (
  organizacion_id = (select privado.mi_organizacion())
  and (
    (select privado.mi_rol_en_organizacion()) = 'dueno'
    or perfil_id = (select auth.uid())
    or perfil_id in (select ms.perfil_id from public.miembro_sucursales ms)
  )
);

-- organizacion_plan -------------------------------------------------------------------------------------
grant select on public.organizacion_plan to authenticated;

create policy "organizacion_plan: el equipo lee el suyo"
on public.organizacion_plan for select to authenticated
using (organizacion_id = (select privado.mi_organizacion()));

create policy "organizacion_plan: admin lee todos"
on public.organizacion_plan for select to authenticated
using ((select privado.es_admin()));

-- vacantes -----------------------------------------------------------------------------------------
grant insert (sucursal_id, jornada, horas_semana, campos_sector, fecha_inicio, accesibilidad)
  on public.vacantes to authenticated;
grant update (sucursal_id, jornada, horas_semana, campos_sector, fecha_inicio, accesibilidad)
  on public.vacantes to authenticated;

drop policy "vacantes: la empresa lee las suyas" on public.vacantes;
create policy "vacantes: el equipo lee las de sus sucursales"
on public.vacantes for select to authenticated
using (sucursal_id in (select privado.mis_sucursales()));

drop policy "vacantes: candidatos leen las publicadas y vigentes" on public.vacantes;
create policy "vacantes: candidatos leen las publicadas y vigentes"
on public.vacantes for select to authenticated
using (
  (select privado.rol_actual()) = 'candidato'
  and estado = 'publicada'
  and estado_seguridad = 'normal'
  and vence_en > now()
  and sucursal_id not in (select privado.sucursales_ocultas())
);

drop policy "vacantes: la empresa crea en la suya" on public.vacantes;
create policy "vacantes: el equipo crea en sus sucursales"
on public.vacantes for insert to authenticated
with check (sucursal_id in (select privado.mis_sucursales_activas()));

drop policy "vacantes: la empresa edita las suyas" on public.vacantes;
create policy "vacantes: el equipo edita las de sus sucursales"
on public.vacantes for update to authenticated
using (
  sucursal_id in (select privado.mis_sucursales_activas())
  and (estado = 'borrador' or (select privado.mi_rol_en_organizacion()) in ('dueno', 'encargado'))
)
with check (sucursal_id in (select privado.mis_sucursales_activas()));

drop policy "vacantes: la empresa borra sus borradores" on public.vacantes;
create policy "vacantes: el equipo borra los borradores de sus sucursales"
on public.vacantes for delete to authenticated
using (sucursal_id in (select privado.mis_sucursales_activas()) and estado = 'borrador');

---------------------------------------------------------------------------------------------------
-- Cierre: solo las funciones de esta migración.
---------------------------------------------------------------------------------------------------
revoke all on function
  privado.ajuste_numero(text, numeric), privado.estados_organizacion(), privado.cuidar_rfc(),
  privado.cuidar_sucursal(), privado.estados_plan(), privado.plan_de(uuid),
  privado.completar_organizacion_nueva(), privado.organizacion_con_vacante_publicada(uuid), privado.mi_rol_en_organizacion(), privado.mis_sucursales(),
  privado.mis_sucursales_activas(), privado.sucursales_ocultas(),
  privado.sucursal_con_vacante_publicada(uuid), privado.vacante_a_sucursal()
  from public, anon, authenticated;
grant execute on function
  privado.organizacion_con_vacante_publicada(uuid), privado.mi_rol_en_organizacion(), privado.mis_sucursales(), privado.mis_sucursales_activas(),
  privado.sucursales_ocultas(), privado.sucursal_con_vacante_publicada(uuid)
  to authenticated;
-- C revisa con la llave de servicio (pagos, tareas programadas).
grant execute on function privado.plan_de(uuid) to service_role;
