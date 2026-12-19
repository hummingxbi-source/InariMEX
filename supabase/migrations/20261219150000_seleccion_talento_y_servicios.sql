-- Parte B · las demás tablas de empresa: descarte, notas, cambios por revisar, base de talentos,
-- headhunting, facturas y estadísticas. Ver docs/EMPRESA-CIERRE.md (4, 5.3 y 6.4) y D-063.
--
-- No están aquí porque son de otra parte: mensajes, reportes, planes, suscripciones, pagos, avisos y
-- catálogos (C); encuesta y "ocultar mi perfil a estas empresas" (A).

---------------------------------------------------------------------------------------------------
-- preguntas_descarte (RF-102): hasta 5 por vacante, de Sí o No.
---------------------------------------------------------------------------------------------------
create table public.preguntas_descarte (
  id uuid primary key default gen_random_uuid(),
  vacante_id uuid not null references public.vacantes (id) on delete cascade,
  orden smallint not null check (orden between 1 and 5),
  texto text not null check (char_length(btrim(texto)) between 5 and 200),
  respuesta_esperada boolean not null,
  creado_en timestamptz not null default now(),
  unique (vacante_id, orden) deferrable initially immediate
);

comment on table public.preguntas_descarte is
  'Parte B. Preguntas de Sí o No. respuesta_esperada nunca se le manda al candidato (D-041).';

-- Con postulantes ya no se cambian: todos deben contestar lo mismo.
create function privado.cuidar_preguntas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Si la vacante se está borrando ya no existe, y sus preguntas se van con ella.
  if exists (
    select 1 from public.postulaciones p
     where p.vacante_id = coalesce(new.vacante_id, old.vacante_id)
  ) and exists (
    select 1 from public.vacantes v where v.id = coalesce(new.vacante_id, old.vacante_id)
  ) then
    raise exception 'La vacante ya tiene postulantes: sus preguntas no se cambian'
      using errcode = 'check_violation', hint = 'ya_hay_postulantes';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger preguntas_descarte_cuidar
before insert or update or delete on public.preguntas_descarte
for each row execute function privado.cuidar_preguntas();

-- La empresa lee aquí lo que espera de cada una.
create function public.preguntas_con_respuesta(p_vacante_id uuid)
returns table (id uuid, orden smallint, texto text, respuesta_esperada boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.orden, q.texto, q.respuesta_esperada
    from public.preguntas_descarte q
   where q.vacante_id = p_vacante_id and privado.atiendo_vacante(p_vacante_id)
   order by q.orden
$$;

---------------------------------------------------------------------------------------------------
-- postularme ahora recibe las respuestas: [{"pregunta_id": uuid, "respuesta": true|false}]. Llamarla
-- sin ellas sigue funcionando si la vacante no tiene preguntas. Pista nueva: faltan_respuestas.
---------------------------------------------------------------------------------------------------
drop function public.postularme(uuid);

create function public.postularme(p_vacante_id uuid, p_respuestas jsonb default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  vacante public.vacantes%rowtype;
  nueva uuid;
  preguntas int;
  contestadas int;
  cumple boolean;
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
     and estado_seguridad = 'normal'
     and vence_en > now()
     and sucursal_id not in (select privado.sucursales_ocultas())
     for share;
  if vacante.id is null then
    raise exception 'La vacante ya no recibe postulaciones'
      using errcode = 'check_violation', hint = 'vacante_no_disponible';
  end if;

  -- RN-15: con preguntas de descarte hay que contestarlas todas. No cumplir no impide postularse.
  select count(*) into preguntas from public.preguntas_descarte q where q.vacante_id = vacante.id;
  if preguntas = 0 then
    p_respuestas := null;
  else
    select count(distinct q.id), bool_and((r.value ->> 'respuesta')::boolean = q.respuesta_esperada)
      into contestadas, cumple
      from jsonb_array_elements(case when jsonb_typeof(p_respuestas) = 'array' then p_respuestas else '[]' end) r
      join public.preguntas_descarte q
        on q.vacante_id = vacante.id and q.id::text = r.value ->> 'pregunta_id'
     where jsonb_typeof(r.value -> 'respuesta') = 'boolean';
    if contestadas <> preguntas or jsonb_array_length(p_respuestas) <> preguntas then
      raise exception 'Contesta todas las preguntas de la empresa'
        using errcode = 'check_violation', hint = 'faltan_respuestas';
    end if;
  end if;

  begin
    insert into public.postulaciones (
      candidato_id, vacante_id, organizacion_id, coincidencia, respuestas_descarte, cumple_descarte
    )
    values (
      yo, vacante.id, vacante.organizacion_id, privado.calcular_coincidencia(yo, vacante.id), p_respuestas, cumple
    )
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

comment on function public.postularme(uuid, jsonb) is
  'Parte C. Postula al candidato de la sesión. Errores con pista: sin_permiso, cv_incompleto, '
  'vacante_no_disponible, ya_postulado, faltan_respuestas.';

---------------------------------------------------------------------------------------------------
-- Lo interno de cada proceso: motivo de descarte (6.4) y notas (4.4). El candidato no los ve.
---------------------------------------------------------------------------------------------------
create table public.postulacion_descartes (
  postulacion_id uuid primary key references public.postulaciones (id) on delete cascade,
  motivo text not null check (motivo in (
    'no_cumple_requisito', 'experiencia_insuficiente', 'horario', 'sueldo_fuera_de_rango', 'distancia',
    'no_respondio', 'no_se_presento', 'ya_no_le_interesa', 'vacante_cubierta', 'otro'
  )),
  creado_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
comment on table public.postulacion_descartes is 'Parte B. Motivo interno y opcional. Lista cerrada, sin texto libre.';

create table public.notas_internas (
  id uuid primary key default gen_random_uuid(),
  postulacion_id uuid not null references public.postulaciones (id) on delete cascade,
  autor_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  texto text not null check (char_length(btrim(texto)) between 1 and 1000),
  creado_en timestamptz not null default now()
);
comment on table public.notas_internas is
  'Parte B. Son datos personales: el candidato tiene derecho a pedirlas (EMPRESA-CIERRE 4.4).';
create index notas_internas_postulacion on public.notas_internas (postulacion_id, creado_en);

---------------------------------------------------------------------------------------------------
-- cambios_por_revisar: la versión nueva de algo ya aprobado. La anterior sigue vigente hasta que Luis
-- apruebe (RF-98).
--   vacante    puesto, sueldo, descripción o dirección de una publicada: la base los aparta sola
--   sucursal   domicilio: con proponer_domicilio
---------------------------------------------------------------------------------------------------
create table public.cambios_por_revisar (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid references public.sucursales (id) on delete cascade,
  vacante_id uuid references public.vacantes (id) on delete cascade,
  datos jsonb not null check (jsonb_typeof(datos) = 'object'),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado', 'reemplazado')),
  nota text check (char_length(nota) <= 500),
  creado_por uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now(),
  resuelto_en timestamptz,
  constraint cambios_de_una_cosa check ((sucursal_id is null) <> (vacante_id is null))
);
comment on table public.cambios_por_revisar is 'Parte B. Ediciones que esperan revisión (RF-98).';
create unique index cambios_pendiente_vacante on public.cambios_por_revisar (vacante_id) where estado = 'pendiente';
create unique index cambios_pendiente_sucursal on public.cambios_por_revisar (sucursal_id) where estado = 'pendiente';
create index cambios_empresa on public.cambios_por_revisar (organizacion_id, creado_en desc);

create function privado.apartar_cambios_vacante()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  apartados jsonb;
begin
  if privado.rol_actual() is distinct from 'empresa' or old.estado not in ('publicada', 'pausada')
     or new.estado = 'cerrada' then
    return new;
  end if;
  select jsonb_object_agg(n.key, n.value) into apartados
    from jsonb_each(to_jsonb(new)) n
   where n.key in ('titulo', 'descripcion', 'sueldo_min', 'sueldo_max', 'direccion', 'municipio', 'campos_sector')
     and n.value is distinct from to_jsonb(old) -> n.key;
  if apartados is null then
    return new;
  end if;

  -- Se guarda encima de lo que ya estuviera pendiente de esa vacante.
  insert into public.cambios_por_revisar as c (organizacion_id, vacante_id, datos, creado_por)
  values (old.organizacion_id, old.id, apartados, auth.uid())
  on conflict (vacante_id) where estado = 'pendiente'
  do update set datos = c.datos || excluded.datos, creado_por = excluded.creado_por, creado_en = now();

  new.titulo := old.titulo;
  new.descripcion := old.descripcion;
  new.sueldo_min := old.sueldo_min;
  new.sueldo_max := old.sueldo_max;
  new.direccion := old.direccion;
  new.municipio := old.municipio;
  new.campos_sector := old.campos_sector;
  return new;
end;
$$;

-- Después de vacantes_actualizado_en y vacantes_reglas (orden alfabético): el salario mínimo ya se
-- revisó sobre el valor nuevo.
create trigger vacantes_z_apartar_cambios
before update on public.vacantes
for each row execute function privado.apartar_cambios_vacante();

create function public.proponer_domicilio(
  p_sucursal_id uuid, p_domicilio text, p_municipio text, p_cp text, p_latitud numeric, p_longitud numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
begin
  if not exists (
    select 1 from public.sucursales s
     where s.id = p_sucursal_id and s.organizacion_id = mia and s.estado_verificacion = 'verificada' and s.estado = 'activa'
  ) then
    raise exception 'No encontramos esa sucursal' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if p_cp !~ '^(0[1-9]|1[0-6]|5[0-7])[0-9]{3}$' or p_cp is null or char_length(btrim(coalesce(p_domicilio, ''))) < 5
     or char_length(btrim(coalesce(p_municipio, ''))) < 2 then
    raise exception 'Revisa el domicilio' using errcode = 'check_violation', hint = 'domicilio_no_valido';
  end if;
  insert into public.cambios_por_revisar as c (organizacion_id, sucursal_id, datos, creado_por)
  values (mia, p_sucursal_id, jsonb_build_object(
    'domicilio', btrim(p_domicilio), 'municipio', btrim(p_municipio), 'cp', p_cp,
    'latitud', p_latitud, 'longitud', p_longitud), auth.uid())
  on conflict (sucursal_id) where estado = 'pendiente'
  do update set datos = excluded.datos, creado_por = excluded.creado_por, creado_en = now();
end;
$$;

create function public.resolver_cambio(p_id uuid, p_aprobar boolean, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.cambios_por_revisar%rowtype;
begin
  perform privado.exigir_admin();
  select x.* into c from public.cambios_por_revisar x where x.id = p_id and x.estado = 'pendiente' for update;
  if c.id is null then
    raise exception 'Ese cambio ya se resolvió' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  if not p_aprobar and nullif(btrim(p_nota), '') is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  if p_aprobar and c.vacante_id is not null then
    update public.vacantes v
       set titulo = n.titulo, descripcion = n.descripcion, sueldo_min = n.sueldo_min, sueldo_max = n.sueldo_max,
           direccion = n.direccion, municipio = n.municipio, campos_sector = n.campos_sector
      from (select (jsonb_populate_record(va, c.datos)).* from public.vacantes va where va.id = c.vacante_id) n
     where v.id = n.id;
  elsif p_aprobar then
    update public.sucursales s
       set domicilio = n.domicilio, municipio = n.municipio, cp = n.cp, latitud = n.latitud, longitud = n.longitud
      from (select (jsonb_populate_record(su, c.datos)).* from public.sucursales su where su.id = c.sucursal_id) n
     where s.id = n.id;
  end if;
  update public.cambios_por_revisar
     set estado = case when p_aprobar then 'aprobado' else 'rechazado' end,
         nota = nullif(btrim(p_nota), ''), resuelto_en = now()
   where id = c.id;
  perform privado.registrar_auditoria(
    'cambio.resolver', 'cambio', c.id::text, jsonb_build_object('aprobado', p_aprobar)
  );
end;
$$;

---------------------------------------------------------------------------------------------------
-- Base de talentos: abrir CV con tope, guardar e invitar a postularse (RF-45, RF-116).
---------------------------------------------------------------------------------------------------
create table public.listas_guardadas (
  id uuid primary key default gen_random_uuid(),
  sucursal_id uuid not null references public.sucursales (id) on delete cascade,
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  -- Para qué vacante lo guardó, si fue desde el recorrido.
  vacante_id uuid references public.vacantes (id) on delete set null,
  guardado_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  unique (sucursal_id, candidato_id)
);
comment on table public.listas_guardadas is 'Parte B. Personas guardadas de la base de talentos, por sucursal.';
create index listas_guardadas_candidato on public.listas_guardadas (candidato_id);

create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  vacante_id uuid not null references public.vacantes (id) on delete cascade,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  -- Vencida = enviada con vence_en en el pasado.
  estado text not null default 'enviada' check (estado in ('enviada', 'aceptada', 'no_acepto')),
  vence_en timestamptz not null default now() + interval '14 days',
  creada_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  respondida_en timestamptz,
  unique (vacante_id, candidato_id)
);
comment on table public.invitaciones is 'Parte B. Invitaciones a postularse (RF-116). Aceptar no da el contacto.';
create index invitaciones_candidato on public.invitaciones (candidato_id, creado_en desc);
create index invitaciones_empresa on public.invitaciones (organizacion_id, creado_en desc);

-- ¿La persona está en la base y la empresa puede usarla hoy? En gracia, vencida o en disputa, no.
create function privado.puedo_usar_la_base(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from privado.mis_sucursales_activas())
     and exists (select 1 from public.organizaciones e where e.id = privado.mi_organizacion() and e.estado_verificacion = 'verificada')
     and coalesce((select p.estado in ('prueba', 'activo') from privado.plan_de(privado.mi_organizacion()) p), false)
     and exists (select 1 from public.candidatos c where c.perfil_id = p_candidato_id and c.visible)
$$;

-- Ahora también ve a quien abrió desde la base en los últimos 30 días, mientras siga visible y el plan
-- lo permita.
create or replace function privado.veo_al_candidato(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.rol_actual() = 'empresa'
     and (
       (privado.puede_ver_perfil(privado.mi_organizacion(), p_candidato_id)
        and exists (
          select 1
            from public.postulaciones p
            join public.vacantes v on v.id = p.vacante_id
           where p.candidato_id = p_candidato_id
             and p.estado <> 'retirada'
             and v.sucursal_id in (select privado.mis_sucursales_activas())
        ))
       or (exists (
             select 1 from public.vistas_perfil vp
              where vp.candidato_id = p_candidato_id and vp.origen = 'base'
                and vp.organizacion_id = privado.mi_organizacion() and vp.creado_en > now() - interval '30 days'
           )
           and privado.puedo_usar_la_base(p_candidato_id))
     )
$$;

-- Abre el CV completo de alguien de la base. Gasta del límite una vez por persona cada 30 días.
-- Topes: por usuario al día y total de la prueba. El límite mensual de cada plan va aquí cuando C
-- tenga `planes`.
-- Pistas: sin_permiso · tope_diario · tope_de_prueba
create function public.abrir_cv_de_la_base(p_candidato_id uuid)
returns table (
  perfil_id uuid, sector text, foto_path text, municipio text, puesto_deseado text, resumen text,
  sueldo_min integer, sueldo_max integer, turnos text[], habilidades text[], idiomas text[],
  disponibilidad text, sin_experiencia boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.mi_organizacion();
begin
  if mia is null or not privado.puedo_usar_la_base(p_candidato_id) then
    raise exception 'No puedes abrir ese CV' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  -- Candado por empresa: dos pestañas a la vez no se brincan el tope.
  perform 1 from public.organizacion_plan ep where ep.organizacion_id = mia for update;

  if not exists (
    select 1 from public.vistas_perfil vp
     where vp.organizacion_id = mia and vp.candidato_id = p_candidato_id and vp.origen = 'base'
       and vp.creado_en > now() - interval '30 days'
  ) then
    if (select count(*) from public.vistas_perfil vp
         where vp.usuario_id = auth.uid() and vp.origen = 'base' and vp.creado_en > now() - interval '1 day')
       >= privado.ajuste_numero('talento.cv_por_dia_usuario', 40) then
      raise exception 'Llegaste al tope de CV de hoy' using errcode = 'check_violation', hint = 'tope_diario';
    end if;
    if (select p.estado from privado.plan_de(mia) p) = 'prueba'
       and (select count(*) from public.vistas_perfil vp where vp.organizacion_id = mia and vp.origen = 'base')
           >= privado.ajuste_numero('talento.cv_en_la_prueba', 10) then
      raise exception 'Ya usaste los CV de tu prueba' using errcode = 'check_violation', hint = 'tope_de_prueba';
    end if;
    insert into public.vistas_perfil (organizacion_id, usuario_id, candidato_id, origen, sucursal_id)
    values (mia, auth.uid(), p_candidato_id, 'base',
            (select ms.sucursal_id from public.miembro_sucursales ms where ms.perfil_id = auth.uid()
              order by ms.creado_en limit 1));
  end if;

  return query
    select c.perfil_id, c.sector, c.foto_path, c.municipio, c.puesto_deseado, c.resumen, c.sueldo_min,
           c.sueldo_max, c.turnos, c.habilidades, c.idiomas, c.disponibilidad, c.sin_experiencia
      from public.candidatos c where c.perfil_id = p_candidato_id;
end;
$$;

-- Pistas: sin_permiso · vacante_no_disponible · ya_invitado · tope_diario · tope_del_candidato
create function public.invitar_candidato(p_vacante_id uuid, p_candidato_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.mi_organizacion();
  nueva uuid;
begin
  if mia is null or not privado.atiendo_vacante(p_vacante_id) or not privado.puedo_usar_la_base(p_candidato_id) then
    raise exception 'No puedes invitar a esa persona' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if not exists (
    select 1 from public.vacantes v
     where v.id = p_vacante_id and v.estado = 'publicada' and v.estado_seguridad = 'normal' and v.vence_en > now()
  ) then
    raise exception 'La vacante no está publicada' using errcode = 'check_violation', hint = 'vacante_no_disponible';
  end if;
  if exists (select 1 from public.postulaciones p where p.vacante_id = p_vacante_id and p.candidato_id = p_candidato_id)
     or exists (select 1 from public.invitaciones i where i.vacante_id = p_vacante_id and i.candidato_id = p_candidato_id) then
    raise exception 'Ya la invitaste o ya se postuló' using errcode = 'unique_violation', hint = 'ya_invitado';
  end if;
  -- Candados: la empresa y la persona, para que los topes cuenten bien con invitaciones simultáneas.
  perform 1 from public.organizacion_plan ep where ep.organizacion_id = mia for update;
  perform pg_advisory_xact_lock(hashtextextended('invitar:' || p_candidato_id::text, 0));
  if (select count(*) from public.invitaciones i where i.organizacion_id = mia and i.creado_en > now() - interval '1 day')
     >= privado.ajuste_numero('invitaciones.por_dia_empresa', 20) then
    raise exception 'Llegaste al tope de invitaciones de hoy' using errcode = 'check_violation', hint = 'tope_diario';
  end if;
  if (select count(*) from public.invitaciones i where i.candidato_id = p_candidato_id and i.creado_en > now() - interval '7 days')
     >= privado.ajuste_numero('invitaciones.por_semana_candidato', 3) then
    raise exception 'Esta persona ya recibió muchas invitaciones esta semana'
      using errcode = 'check_violation', hint = 'tope_del_candidato';
  end if;
  insert into public.invitaciones (vacante_id, organizacion_id, candidato_id, creada_por)
  values (p_vacante_id, mia, p_candidato_id, auth.uid())
  returning id into nueva;
  return nueva;
end;
$$;

-- "No me interesa". Para aceptar, el candidato se postula y la invitación se marca sola.
create function public.rechazar_invitacion(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitaciones set estado = 'no_acepto', respondida_en = now()
   where id = p_id and candidato_id = auth.uid() and estado = 'enviada';
  if not found then
    raise exception 'No encontramos esa invitación' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
end;
$$;

create function privado.aceptar_invitacion_al_postularse()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitaciones set estado = 'aceptada', respondida_en = now()
   where vacante_id = new.vacante_id and candidato_id = new.candidato_id and estado = 'enviada' and vence_en > now();
  return new;
end;
$$;

create trigger postulaciones_acepta_invitacion
after insert on public.postulaciones
for each row execute function privado.aceptar_invitacion_al_postularse();

---------------------------------------------------------------------------------------------------
-- Headhunting: la empresa lo pide, Luis propone una terna.
---------------------------------------------------------------------------------------------------
create table public.headhunting_solicitudes (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid not null,
  puesto text not null check (char_length(btrim(puesto)) between 3 and 120),
  sector text not null check (sector in ('salud', 'restaurantes', 'escuelas')),
  plazas smallint not null default 1 check (plazas between 1 and 50),
  sueldo_min integer check (sueldo_min between 1000 and 1000000),
  sueldo_max integer check (sueldo_max between 1000 and 1000000),
  detalles text not null check (char_length(btrim(detalles)) between 10 and 2000),
  estado text not null default 'recibida' check (estado in (
    'recibida', 'en_busqueda', 'terna_lista', 'cerrada', 'cancelada'
  )),
  creada_por uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (organizacion_id, sucursal_id) references public.sucursales (organizacion_id, id),
  check (sueldo_min is null or sueldo_max is null or sueldo_min <= sueldo_max)
);
comment on table public.headhunting_solicitudes is 'Parte B. Solicitud de headhunting; la atiende Luis.';
create index headhunting_empresa on public.headhunting_solicitudes (organizacion_id, creado_en desc);
create trigger headhunting_actualizado_en
before update on public.headhunting_solicitudes
for each row execute function privado.tocar_actualizado_en();

create table public.headhunting_ternas (
  solicitud_id uuid not null references public.headhunting_solicitudes (id) on delete cascade,
  posicion smallint not null check (posicion between 1 and 3),
  -- Puede ser alguien sin cuenta: entonces solo va el resumen que escribe Luis.
  candidato_id uuid references public.candidatos (perfil_id) on delete set null,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 120),
  resumen text not null check (char_length(resumen) <= 2000),
  respuesta text check (respuesta in ('interesa', 'no_interesa')),
  creado_en timestamptz not null default now(),
  primary key (solicitud_id, posicion)
);
comment on table public.headhunting_ternas is 'Parte B. Las tres personas que propone Luis para una solicitud.';

---------------------------------------------------------------------------------------------------
-- solicitudes_factura (5.3): se crea sola al pagar (la inserta C) y Luis sube PDF y XML.
---------------------------------------------------------------------------------------------------
alter table public.organizaciones add column uso_cfdi text check (uso_cfdi ~ '^[A-Z]{1,2}[0-9]{2}$');
comment on column public.organizaciones.uso_cfdi is 'Uso de CFDI que eligió el dueño una vez (EMPRESA-CIERRE 5.3).';

create table public.solicitudes_factura (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  rfc_id uuid not null,
  -- Id del pago de C. Pasa a llave foránea cuando exista `pagos`.
  pago_id uuid not null unique,
  subtotal_centavos bigint not null check (subtotal_centavos > 0),
  iva_centavos bigint not null check (iva_centavos >= 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'lista')),
  pdf_path text check (char_length(pdf_path) <= 200),
  xml_path text check (char_length(xml_path) <= 200),
  creado_en timestamptz not null default now(),
  lista_en timestamptz,
  foreign key (organizacion_id, rfc_id) references public.organizacion_rfc (organizacion_id, id),
  constraint factura_lista_con_archivos check (estado = 'pendiente' or (pdf_path is not null and xml_path is not null))
);
comment on table public.solicitudes_factura is 'Parte B. Facturas a organizaciones. Los montos salen del pago, nunca del navegador.';
create index solicitudes_factura_empresa on public.solicitudes_factura (organizacion_id, creado_en desc);

-- Solo se factura a un RFC verificado de esa organización (regla de fraude 5).
create function privado.factura_a_rfc_verificado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.organizacion_rfc r where r.id = new.rfc_id and r.estado = 'verificado') then
    raise exception 'Solo se factura a un RFC verificado' using errcode = 'check_violation', hint = 'rfc_sin_verificar';
  end if;
  return new;
end;
$$;

create trigger solicitudes_factura_rfc
before insert or update of rfc_id on public.solicitudes_factura
for each row execute function privado.factura_a_rfc_verificado();

---------------------------------------------------------------------------------------------------
-- Estadísticas por vacante (4.5)
---------------------------------------------------------------------------------------------------
create table public.vacante_vistas (
  vacante_id uuid not null references public.vacantes (id) on delete cascade,
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (vacante_id, candidato_id)
);
comment on table public.vacante_vistas is
  'Parte B. Cuántas personas vieron la vacante. La empresa solo ve el número, nunca quiénes.';
create index vacante_vistas_candidato on public.vacante_vistas (candidato_id);

create function public.estadisticas_vacante(p_vacante_id uuid)
returns table (
  vistas bigint, postulaciones bigint, cumplen bigint, por_estado jsonb, horas_primera_respuesta numeric,
  contratados bigint, plazas smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select va.id, va.plazas from public.vacantes va
     where va.id = p_vacante_id and va.sucursal_id in (select privado.mis_sucursales())
  ), p as (
    select po.id, po.estado, po.cumple_descarte, po.creado_en,
           (select min(ev.creado_en) from public.postulacion_eventos ev
             where ev.postulacion_id = po.id and ev.actor_rol = 'empresa' and ev.a_estado <> 'vista') as respuesta_en
      from public.postulaciones po join v on v.id = po.vacante_id
  )
  select (select count(*) from public.vacante_vistas vv where vv.vacante_id = v.id),
         (select count(*) from p),
         (select count(*) from p where p.cumple_descarte),
         (select coalesce(jsonb_object_agg(x.estado, x.n), '{}'::jsonb)
            from (select p.estado, count(*) as n from p group by p.estado) x),
         (select round((avg(extract(epoch from p.respuesta_en - p.creado_en)) / 3600)::numeric, 1) from p),
         (select count(*) from p where p.estado = 'contratado'),
         v.plazas
    from v
$$;

---------------------------------------------------------------------------------------------------
-- RLS
---------------------------------------------------------------------------------------------------
alter table public.preguntas_descarte enable row level security;
alter table public.postulacion_descartes enable row level security;
alter table public.notas_internas enable row level security;
alter table public.cambios_por_revisar enable row level security;
alter table public.listas_guardadas enable row level security;
alter table public.invitaciones enable row level security;
alter table public.headhunting_solicitudes enable row level security;
alter table public.headhunting_ternas enable row level security;
alter table public.solicitudes_factura enable row level security;
alter table public.vacante_vistas enable row level security;

revoke all on public.preguntas_descarte, public.postulacion_descartes, public.notas_internas,
  public.cambios_por_revisar, public.listas_guardadas, public.invitaciones,
  public.headhunting_solicitudes, public.headhunting_ternas, public.solicitudes_factura,
  public.vacante_vistas from anon, authenticated;

-- preguntas_descarte: sin respuesta_esperada en la lectura directa.
grant select (id, vacante_id, orden, texto, creado_en) on public.preguntas_descarte to authenticated;
grant insert (id, vacante_id, orden, texto, respuesta_esperada), update (orden, texto, respuesta_esperada), delete
  on public.preguntas_descarte to authenticated;
create policy "preguntas_descarte: se leen con su vacante"
on public.preguntas_descarte for select to authenticated
using (exists (select 1 from public.vacantes v where v.id = vacante_id));
create policy "preguntas_descarte: el equipo las agrega"
on public.preguntas_descarte for insert to authenticated with check ((select privado.atiendo_vacante(vacante_id)));
create policy "preguntas_descarte: el equipo las edita"
on public.preguntas_descarte for update to authenticated
using ((select privado.atiendo_vacante(vacante_id))) with check ((select privado.atiendo_vacante(vacante_id)));
create policy "preguntas_descarte: el equipo las borra"
on public.preguntas_descarte for delete to authenticated using ((select privado.atiendo_vacante(vacante_id)));

-- Lo interno: solo el equipo de la sucursal. Pide rol empresa porque el candidato sí ve su postulación.
grant select, insert (postulacion_id, motivo), update (motivo) on public.postulacion_descartes to authenticated;
create policy "postulacion_descartes: el equipo lee"
on public.postulacion_descartes for select to authenticated
using ((select privado.rol_actual()) in ('empresa', 'admin')
  and exists (select 1 from public.postulaciones p where p.id = postulacion_id));
create policy "postulacion_descartes: el equipo anota el de alguien descartado"
on public.postulacion_descartes for insert to authenticated
with check ((select privado.rol_actual()) = 'empresa'
  and exists (select 1 from public.postulaciones p where p.id = postulacion_id and p.estado = 'descartado'));
create policy "postulacion_descartes: el equipo corrige"
on public.postulacion_descartes for update to authenticated
using ((select privado.rol_actual()) = 'empresa'
  and exists (select 1 from public.postulaciones p where p.id = postulacion_id));

grant select, insert (id, postulacion_id, texto), delete on public.notas_internas to authenticated;
create policy "notas_internas: el equipo y admin leen"
on public.notas_internas for select to authenticated
using ((select privado.rol_actual()) in ('empresa', 'admin')
  and exists (select 1 from public.postulaciones p where p.id = postulacion_id));
create policy "notas_internas: el equipo escribe"
on public.notas_internas for insert to authenticated
with check ((select privado.rol_actual()) = 'empresa'
  and exists (select 1 from public.postulaciones p where p.id = postulacion_id));
create policy "notas_internas: cada quien borra las suyas"
on public.notas_internas for delete to authenticated
using (autor_id = (select auth.uid())
  and exists (select 1 from public.postulaciones p where p.id = postulacion_id));

grant select on public.cambios_por_revisar, public.invitaciones to authenticated;
create policy "cambios_por_revisar: el equipo lee los suyos"
on public.cambios_por_revisar for select to authenticated
using (sucursal_id in (select privado.mis_sucursales())
  or ((select privado.rol_actual()) = 'empresa' and exists (select 1 from public.vacantes v where v.id = vacante_id)));
create policy "cambios_por_revisar: admin lee todos"
on public.cambios_por_revisar for select to authenticated using ((select privado.es_admin()));

create policy "invitaciones: el candidato lee las suyas"
on public.invitaciones for select to authenticated using ((select privado.es_candidato_dueno(candidato_id)));
create policy "invitaciones: el equipo lee las de sus vacantes"
on public.invitaciones for select to authenticated
using ((select privado.rol_actual()) = 'empresa' and exists (select 1 from public.vacantes v where v.id = vacante_id));
create policy "invitaciones: admin lee todas"
on public.invitaciones for select to authenticated using ((select privado.es_admin()));

grant select, insert (id, sucursal_id, candidato_id, vacante_id), delete on public.listas_guardadas to authenticated;
create policy "listas_guardadas: el equipo lee las de sus sucursales"
on public.listas_guardadas for select to authenticated
using (sucursal_id in (select privado.mis_sucursales_activas()));
create policy "listas_guardadas: el equipo guarda a alguien visible"
on public.listas_guardadas for insert to authenticated
with check (sucursal_id in (select privado.mis_sucursales_activas())
  and (select privado.puedo_usar_la_base(candidato_id))
  and (vacante_id is null or (select privado.atiendo_vacante(vacante_id))));
create policy "listas_guardadas: el equipo quita"
on public.listas_guardadas for delete to authenticated
using (sucursal_id in (select privado.mis_sucursales_activas()));

grant select, insert (id, organizacion_id, sucursal_id, puesto, sector, plazas, sueldo_min, sueldo_max, detalles)
  on public.headhunting_solicitudes to authenticated;
-- El estado lo mueve Luis (update con política de admin).
grant update (estado) on public.headhunting_solicitudes to authenticated;
create policy "headhunting_solicitudes: dueño y encargado leen"
on public.headhunting_solicitudes for select to authenticated
using (sucursal_id in (select privado.mis_sucursales()) and (select privado.mi_rol_en_organizacion()) in ('dueno', 'encargado'));
create policy "headhunting_solicitudes: dueño y encargado piden"
on public.headhunting_solicitudes for insert to authenticated
with check (sucursal_id in (select privado.mis_sucursales_activas())
  and (select privado.mi_rol_en_organizacion()) in ('dueno', 'encargado')
  and exists (select 1 from public.organizaciones e where e.id = organizacion_id and e.estado_verificacion = 'verificada'));
create policy "headhunting_solicitudes: admin lee"
on public.headhunting_solicitudes for select to authenticated using ((select privado.es_admin()));
create policy "headhunting_solicitudes: admin mueve"
on public.headhunting_solicitudes for update to authenticated
using ((select privado.es_admin())) with check ((select privado.es_admin()));

grant select, insert, delete, update (respuesta) on public.headhunting_ternas to authenticated;
-- Solicitud visible y terna ya entregada.
create policy "headhunting_ternas: la empresa la lee cuando está lista"
on public.headhunting_ternas for select to authenticated
using ((select privado.rol_actual()) = 'empresa' and exists (
  select 1 from public.headhunting_solicitudes h where h.id = solicitud_id and h.estado in ('terna_lista', 'cerrada')));
create policy "headhunting_ternas: la empresa contesta"
on public.headhunting_ternas for update to authenticated
using ((select privado.rol_actual()) = 'empresa' and exists (
  select 1 from public.headhunting_solicitudes h where h.id = solicitud_id and h.estado = 'terna_lista'));
create policy "headhunting_ternas: admin lee"
on public.headhunting_ternas for select to authenticated using ((select privado.es_admin()));
create policy "headhunting_ternas: admin propone"
on public.headhunting_ternas for insert to authenticated with check ((select privado.es_admin()));
create policy "headhunting_ternas: admin quita"
on public.headhunting_ternas for delete to authenticated using ((select privado.es_admin()));

grant select on public.solicitudes_factura to authenticated;
grant update (estado, pdf_path, xml_path, lista_en) on public.solicitudes_factura to authenticated;
grant update (uso_cfdi) on public.organizaciones to authenticated;
create policy "solicitudes_factura: el dueño lee las suyas"
on public.solicitudes_factura for select to authenticated
using (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno');
create policy "solicitudes_factura: admin lee"
on public.solicitudes_factura for select to authenticated using ((select privado.es_admin()));
create policy "solicitudes_factura: admin sube la factura"
on public.solicitudes_factura for update to authenticated
using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- vacante_vistas: el candidato solo anota la suya, de una vacante que puede ver. Nadie la lee directo.
grant insert (vacante_id, candidato_id) on public.vacante_vistas to authenticated;
create policy "vacante_vistas: el candidato anota la suya"
on public.vacante_vistas for insert to authenticated
with check ((select privado.es_candidato_dueno(candidato_id))
  and exists (select 1 from public.vacantes v where v.id = vacante_id));

---------------------------------------------------------------------------------------------------
-- Cierre
---------------------------------------------------------------------------------------------------
revoke all on function
  privado.cuidar_preguntas(), privado.apartar_cambios_vacante(), privado.puedo_usar_la_base(uuid),
  privado.aceptar_invitacion_al_postularse(), privado.factura_a_rfc_verificado()
  from public, anon, authenticated;
grant execute on function privado.puedo_usar_la_base(uuid) to authenticated;

revoke all on function
  public.postularme(uuid, jsonb), public.preguntas_con_respuesta(uuid),
  public.proponer_domicilio(uuid, text, text, text, numeric, numeric),
  public.resolver_cambio(uuid, boolean, text), public.abrir_cv_de_la_base(uuid),
  public.invitar_candidato(uuid, uuid), public.rechazar_invitacion(uuid), public.estadisticas_vacante(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.postularme(uuid, jsonb), public.preguntas_con_respuesta(uuid),
  public.proponer_domicilio(uuid, text, text, text, numeric, numeric),
  public.resolver_cambio(uuid, boolean, text), public.abrir_cv_de_la_base(uuid),
  public.invitar_candidato(uuid, uuid), public.rechazar_invitacion(uuid), public.estadisticas_vacante(uuid)
  to authenticated;
