-- Parte B · Fase 0: verificación de la empresa, pausas por seguridad, equipo y cierre de cuenta.
-- Ver docs/EMPRESA-CIERRE.md (2, 3.3, 3.4), docs/EMPRESA-REGISTRO.md (caminos 3 a 5) y D-061.
--
-- Todo lo que cambia un semáforo o el equipo pasa por una función: valida quién, deja el rastro y
-- falla con una pista (hint) para que la pantalla diga qué pasó. Las de administrador exigen segundo
-- factor (privado.es_admin) y son las que usará el panel de C.

---------------------------------------------------------------------------------------------------
-- verificaciones: qué se revisó, resultado y quién. Nunca guarda la imagen de la INE.
---------------------------------------------------------------------------------------------------
create table public.verificaciones (
  id bigint generated always as identity primary key,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid references public.sucursales (id) on delete cascade,
  rfc_id uuid references public.organizacion_rfc (id) on delete cascade,
  tipo text not null check (tipo in (
    'resolucion', 'rfc', 'domicilio', 'correo_empresa', 'ine', 'llamada', 'lista_69b'
  )),
  resultado text not null check (resultado in (
    'enviada', 'aprobada', 'correccion_pedida', 'rechazada', 'coincidencia'
  )),
  -- La lee la empresa cuando es una resolución.
  nota text check (char_length(nota) <= 500),
  revisor_id uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now()
);

comment on table public.verificaciones is
  'Parte B. Historial de revisión de la empresa. Solo resultados, sin documentos de identidad.';
create index verificaciones_empresa on public.verificaciones (organizacion_id, creado_en desc);

---------------------------------------------------------------------------------------------------
-- seguridad_eventos: cada pausa o reactivación, con el motivo que ve la empresa (nunca quién reportó).
---------------------------------------------------------------------------------------------------
create table public.seguridad_eventos (
  id bigint generated always as identity primary key,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid references public.sucursales (id) on delete cascade,
  vacante_id uuid references public.vacantes (id) on delete cascade,
  a_estado text not null check (a_estado in ('normal', 'pausada', 'suspendida', 'cierre_solicitado')),
  motivo text check (char_length(motivo) <= 500),
  actor_id uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now()
);

comment on table public.seguridad_eventos is
  'Parte B. Pausas y reactivaciones. El motivo lo lee la empresa: no debe decir quién reportó.';
create index seguridad_eventos_empresa on public.seguridad_eventos (organizacion_id, creado_en desc);

---------------------------------------------------------------------------------------------------
-- invitaciones_equipo y solicitudes_acceso
---------------------------------------------------------------------------------------------------
create table public.invitaciones_equipo (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid,
  correo text not null check (correo = lower(btrim(correo)) and correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(correo) <= 254),
  rol text not null check (rol in ('dueno', 'encargado', 'reclutador')),
  estado text not null default 'enviada' check (estado in ('enviada', 'aceptada', 'cancelada')),
  -- Vencida = enviada con vence_en en el pasado; no hace falta una tarea que la marque.
  vence_en timestamptz not null default now() + interval '7 days',
  creada_por uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now(),
  foreign key (organizacion_id, sucursal_id) references public.sucursales (organizacion_id, id) on delete cascade,
  constraint invitaciones_equipo_con_sucursal check ((rol = 'dueno') = (sucursal_id is null))
);

create index invitaciones_equipo_empresa on public.invitaciones_equipo (organizacion_id, creado_en desc);
create index invitaciones_equipo_correo on public.invitaciones_equipo (correo) where estado = 'enviada';
comment on table public.invitaciones_equipo is 'Parte B. Invitaciones al equipo; vencen en 7 días (NT-33).';

create table public.solicitudes_acceso (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  perfil_id uuid not null references public.perfiles (id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada')),
  creado_en timestamptz not null default now(),
  resuelta_en timestamptz
);

-- Una pendiente por persona: no sirve para preguntar por muchas empresas a la vez.
create unique index solicitudes_acceso_pendiente on public.solicitudes_acceso (perfil_id)
  where estado = 'pendiente';
create index solicitudes_acceso_empresa on public.solicitudes_acceso (organizacion_id, creado_en desc);
comment on table public.solicitudes_acceso is 'Parte B. "Mi empresa ya está registrada" (camino 5, NT-34).';

---------------------------------------------------------------------------------------------------
-- Exigir dueño: lo repiten varias funciones.
---------------------------------------------------------------------------------------------------
create function privado.exigir_dueno()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if privado.mi_rol_en_organizacion() is distinct from 'dueno' then
    raise exception 'Solo el dueño de la cuenta puede hacer esto'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  return privado.mi_organizacion();
end;
$$;

create function privado.exigir_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.es_admin() then
    raise exception 'Solo un administrador con segundo factor puede hacer esto'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
end;
$$;

---------------------------------------------------------------------------------------------------
-- enviar_a_verificacion: el dueño manda sus datos (RF-95).
-- Pistas: sin_permiso · transicion_invalida · falta_rfc · falta_domicilio · espera_para_reintentar
---------------------------------------------------------------------------------------------------
create function public.enviar_a_verificacion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
  actual text;
  rechazada_en timestamptz;
begin
  select e.estado_verificacion into actual from public.organizaciones e where e.id = mia for update;
  if actual not in ('sin_datos', 'correccion_pedida', 'rechazada') then
    raise exception 'La empresa ya está en revisión o verificada'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  if actual = 'rechazada' then
    select max(v.creado_en) into rechazada_en
      from public.verificaciones v
     where v.organizacion_id = mia and v.tipo = 'resolucion' and v.resultado = 'rechazada'
       and v.sucursal_id is null and v.rfc_id is null;
    if rechazada_en > now() - privado.ajuste_numero('verificacion.dias_para_reintentar', 30) * interval '1 day' then
      raise exception 'Todavía no puedes volver a solicitar'
        using errcode = 'check_violation', hint = 'espera_para_reintentar';
    end if;
  end if;

  if not exists (
    select 1 from public.organizacion_rfc r
     where r.organizacion_id = mia and r.estado <> 'rechazado' and r.constancia_path is not null
  ) then
    raise exception 'Falta el RFC con su constancia' using errcode = 'check_violation', hint = 'falta_rfc';
  end if;
  if exists (
    select 1 from public.sucursales s
     where s.organizacion_id = mia and s.estado = 'activa'
       and (s.domicilio is null or s.municipio is null or s.cp is null)
  ) then
    raise exception 'Falta el domicilio de una sucursal'
      using errcode = 'check_violation', hint = 'falta_domicilio';
  end if;

  update public.sucursales set estado_verificacion = 'pendiente'
   where organizacion_id = mia and estado_verificacion = 'rechazada';
  update public.organizaciones set estado_verificacion = 'en_revision' where id = mia;
  insert into public.verificaciones (organizacion_id, tipo, resultado) values (mia, 'resolucion', 'enviada');
end;
$$;

---------------------------------------------------------------------------------------------------
-- resolver_verificacion: la decisión de Luis. p_tipo dice qué revisa:
--   empresa   la organización completa (aprueba también sus RFC y sucursales pendientes)
--   sucursal  un domicilio nuevo de una empresa ya verificada
--   rfc       un RFC nuevo de una empresa ya verificada
---------------------------------------------------------------------------------------------------
create function public.resolver_verificacion(
  p_tipo text,
  p_id uuid,
  p_resultado text,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  empresa uuid;
  v_sucursal uuid;
  v_rfc uuid;
begin
  perform privado.exigir_admin();
  if p_resultado not in ('aprobada', 'rechazada', 'correccion_pedida')
     or (p_resultado = 'correccion_pedida' and p_tipo <> 'organizacion') then
    raise exception 'Resultado no válido' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  -- Luis no rechaza sin decir por qué (EMPRESA-CIERRE 2.1).
  if p_resultado <> 'aprobada' and nullif(btrim(p_nota), '') is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;

  if p_tipo = 'organizacion' then
    update public.organizaciones
       set estado_verificacion = case p_resultado
             when 'aprobada' then 'verificada' when 'rechazada' then 'rechazada' else 'correccion_pedida' end
     where id = p_id
     returning id into empresa;
    if p_resultado = 'aprobada' then
      update public.organizacion_rfc set estado = 'verificado', verificado_en = now()
       where organizacion_id = p_id and estado = 'pendiente';
      update public.sucursales set estado_verificacion = 'verificada'
       where organizacion_id = p_id and estado_verificacion = 'pendiente';
    elsif p_resultado = 'rechazada' then
      update public.organizacion_rfc set estado = 'rechazado' where organizacion_id = p_id and estado = 'pendiente';
    end if;
  elsif p_tipo = 'sucursal' then
    update public.sucursales
       set estado_verificacion = case p_resultado when 'aprobada' then 'verificada' else 'rechazada' end
     where id = p_id and estado_verificacion = 'pendiente'
       and (p_resultado <> 'aprobada' or (domicilio is not null and cp is not null))
     returning organizacion_id, id into empresa, v_sucursal;
  elsif p_tipo = 'rfc' then
    update public.organizacion_rfc
       set estado = case p_resultado when 'aprobada' then 'verificado' else 'rechazado' end,
           verificado_en = case p_resultado when 'aprobada' then now() end
     where id = p_id and estado = 'pendiente'
     returning organizacion_id, id into empresa, v_rfc;
  end if;

  if empresa is null then
    raise exception 'No hay nada pendiente con ese dato'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  insert into public.verificaciones (organizacion_id, sucursal_id, rfc_id, tipo, resultado, nota, revisor_id)
  values (empresa, v_sucursal, v_rfc, 'resolucion', p_resultado, nullif(btrim(p_nota), ''), auth.uid());
  perform privado.registrar_auditoria(
    'verificacion.resolver', p_tipo, p_id::text, jsonb_build_object('resultado', p_resultado)
  );
end;
$$;

-- Anotar una comprobación suelta: correo, INE, llamada, domicilio o lista 69-B.
create function public.anotar_verificacion(
  p_organizacion_id uuid,
  p_tipo text,
  p_resultado text,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if p_tipo = 'resolucion' then
    raise exception 'La decisión va por resolver_verificacion' using errcode = 'check_violation';
  end if;
  insert into public.verificaciones (organizacion_id, tipo, resultado, nota, revisor_id)
  values (p_organizacion_id, p_tipo, p_resultado, nullif(btrim(p_nota), ''), auth.uid());
end;
$$;

---------------------------------------------------------------------------------------------------
-- Pausar, suspender y reactivar (EMPRESA-CIERRE 3.3). Se da un solo id: vacante, sucursal o empresa.
-- privado.mover_seguridad la usará también la pausa automática por reporte (C).
-- Al reactivar, cada vacante recupera los días que estuvo oculta, una sola vez aunque hubiera estado
-- pausada por dos motivos.
---------------------------------------------------------------------------------------------------
create function privado.mover_seguridad(
  p_objeto text,
  p_id uuid,
  p_estado text,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  empresa uuid;
  v_sucursal uuid;
  v_vacante uuid;
begin
  if p_objeto = 'organizacion' then
    update public.organizaciones
       set estado_seguridad = p_estado,
           cierre_solicitado_en = case when p_estado = 'cierre_solicitado' then now() end
     where id = p_id and estado_seguridad <> p_estado
     returning id into empresa;
  elsif p_objeto = 'sucursal' then
    update public.sucursales set estado_seguridad = p_estado
     where id = p_id and estado_seguridad <> p_estado
     returning organizacion_id, id into empresa, v_sucursal;
  elsif p_objeto = 'vacante' then
    update public.vacantes set estado_seguridad = p_estado
     where id = p_id and estado_seguridad <> p_estado
     returning organizacion_id, sucursal_id, id into empresa, v_sucursal, v_vacante;
  end if;
  if empresa is null then
    raise exception 'No existe o ya está en ese estado'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  insert into public.seguridad_eventos (organizacion_id, sucursal_id, vacante_id, a_estado, motivo, actor_id)
  values (empresa, v_sucursal, v_vacante, p_estado, nullif(btrim(p_motivo), ''), auth.uid());

  -- Vacantes de esa empresa: marcar desde cuándo están ocultas o devolverles el tiempo.
  update public.vacantes v
     set oculta_desde = case when x.oculta then coalesce(v.oculta_desde, now()) end,
         vence_en = case when x.oculta or v.oculta_desde is null then v.vence_en
                         else v.vence_en + (now() - v.oculta_desde) end
    from (
      select va.id, (va.estado_seguridad <> 'normal' or s.estado_seguridad <> 'normal'
                     or e.estado_seguridad <> 'normal') as oculta
        from public.vacantes va
        join public.sucursales s on s.id = va.sucursal_id
        join public.organizaciones e on e.id = va.organizacion_id
       where va.organizacion_id = empresa and va.estado in ('publicada', 'pausada')
    ) x
   where x.id = v.id and x.oculta <> (v.oculta_desde is not null);
end;
$$;

create function public.cambiar_seguridad(p_objeto text, p_id uuid, p_estado text, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if p_estado <> 'normal' and nullif(btrim(p_motivo), '') is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  perform privado.mover_seguridad(p_objeto, p_id, p_estado, p_motivo);
  -- Sin el motivo: puede traer datos personales (RNF-38).
  perform privado.registrar_auditoria(
    'seguridad.cambiar', p_objeto, p_id::text, jsonb_build_object('a', p_estado)
  );
end;
$$;

---------------------------------------------------------------------------------------------------
-- Cerrar la cuenta (3.4) y cerrar una sucursal. Los datos se conservan 90 días: los borra la tarea
-- de C, que antes revisa reportes y disputas. Cerrar no libera el RFC ni borra el historial.
---------------------------------------------------------------------------------------------------
create function public.solicitar_cierre()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
begin
  if exists (select 1 from public.organizaciones e where e.id = mia and e.estado_seguridad = 'suspendida') then
    raise exception 'La cuenta está suspendida' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  update public.vacantes set estado = 'cerrada'
   where organizacion_id = mia and estado in ('en_revision', 'publicada', 'pausada');
  perform privado.mover_seguridad('organizacion', mia, 'cierre_solicitado', 'El dueño pidió cerrar la cuenta');
  perform privado.registrar_auditoria('empresa.solicitar_cierre', 'empresa', mia::text);
end;
$$;

create function public.cerrar_sucursal(p_sucursal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
begin
  -- La última activa no se cierra: para eso se cierra la cuenta.
  if not exists (
    select 1 from public.sucursales s where s.organizacion_id = mia and s.estado = 'activa' and s.id <> p_sucursal_id
  ) then
    raise exception 'Es tu única sucursal' using errcode = 'check_violation', hint = 'ultima_sucursal';
  end if;
  -- Cerrarla no sirve para quitarse una pausa.
  update public.vacantes set estado = 'cerrada'
   where organizacion_id = mia and sucursal_id = p_sucursal_id and estado in ('en_revision', 'publicada', 'pausada');
  update public.sucursales set estado = 'cerrada'
   where id = p_sucursal_id and organizacion_id = mia and estado = 'activa';
  if not found then
    raise exception 'No encontramos esa sucursal' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  perform privado.registrar_auditoria('sucursal.cerrar', 'sucursal', p_sucursal_id::text);
end;
$$;

create function public.confirmar_datos_anuales()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
begin
  update public.organizaciones set datos_confirmados_en = now() where id = mia;
end;
$$;

---------------------------------------------------------------------------------------------------
-- Equipo
---------------------------------------------------------------------------------------------------

-- El dueño invita a cualquiera; el encargado, solo reclutadores de su sucursal.
create function public.invitar_equipo(p_correo text, p_rol text, p_sucursal_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  mi_rol text := privado.mi_rol_en_organizacion();
  mia uuid := privado.mi_organizacion();
  limpio text := lower(btrim(p_correo));
  nueva uuid;
begin
  if mia is null or mi_rol = 'reclutador'
     or (mi_rol = 'encargado' and (p_rol <> 'reclutador' or p_sucursal_id is null))
     or (p_sucursal_id is not null and p_sucursal_id not in (select privado.mis_sucursales_activas())) then
    raise exception 'No puedes invitar a esa persona'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  -- Invitar otra vez al mismo correo reemplaza la anterior.
  update public.invitaciones_equipo set estado = 'cancelada'
   where organizacion_id = mia and correo = limpio and estado = 'enviada';
  insert into public.invitaciones_equipo (organizacion_id, sucursal_id, correo, rol, creada_por)
  values (mia, p_sucursal_id, limpio, p_rol, auth.uid())
  returning id into nueva;
  return nueva;
end;
$$;

create function public.cancelar_invitacion_equipo(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitaciones_equipo i set estado = 'cancelada'
   where i.id = p_id and i.estado = 'enviada' and i.organizacion_id = privado.mi_organizacion()
     and (privado.mi_rol_en_organizacion() = 'dueno'
          or (privado.mi_rol_en_organizacion() = 'encargado' and i.rol = 'reclutador'
              and i.sucursal_id in (select privado.mis_sucursales())));
  if not found then
    raise exception 'No encontramos esa invitación' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
end;
$$;

-- Invitaciones para el correo de la sesión. El correo sale de Auth, no de lo que mande el navegador;
-- Auth solo da sesión con el correo confirmado.
create function public.mis_invitaciones_equipo()
returns table (id uuid, empresa_nombre text, sucursal_nombre text, rol text, vence_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, e.nombre_comercial, coalesce(s.nombre_propio, s.nombre_corto), i.rol, i.vence_en
    from public.invitaciones_equipo i
    join public.organizaciones e on e.id = i.organizacion_id
    left join public.sucursales s on s.id = i.sucursal_id
    join auth.users u on u.id = auth.uid() and lower(u.email) = i.correo
   where i.estado = 'enviada' and i.vence_en > now() and privado.rol_actual() = 'empresa'
   order by i.creado_en desc
$$;

create function public.aceptar_invitacion_equipo(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  i public.invitaciones_equipo%rowtype;
begin
  if privado.rol_actual() is distinct from 'empresa' then
    raise exception 'Usa una cuenta de empresa' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  select inv.* into i
    from public.invitaciones_equipo inv
    join auth.users u on u.id = yo and lower(u.email) = inv.correo
   where inv.id = p_id and inv.estado = 'enviada' and inv.vence_en > now()
     for update of inv;
  if i.id is null then
    raise exception 'La invitación venció o no es para este correo'
      using errcode = 'check_violation', hint = 'invitacion_no_valida';
  end if;
  if privado.mi_organizacion() is not null then
    raise exception 'Esta cuenta ya pertenece a una empresa'
      using errcode = 'check_violation', hint = 'ya_tiene_empresa';
  end if;
  insert into public.miembros (organizacion_id, perfil_id, rol) values (i.organizacion_id, yo, i.rol);
  if i.sucursal_id is not null then
    insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id)
    values (i.organizacion_id, yo, i.sucursal_id);
  end if;
  update public.invitaciones_equipo set estado = 'aceptada' where id = i.id;
end;
$$;

-- El dueño cambia el rol y las sucursales de alguien de su equipo.
create function public.asignar_miembro(p_perfil_id uuid, p_rol text, p_sucursales uuid[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
  rol_actual text;
begin
  -- Candado por empresa: dos dueños a la vez no pueden dejarla sin ninguno.
  perform 1 from public.organizaciones e where e.id = mia for update;
  select m.rol into rol_actual from public.miembros m where m.organizacion_id = mia and m.perfil_id = p_perfil_id;
  if rol_actual is null then
    raise exception 'Esa persona no es de tu equipo' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if rol_actual = 'dueno' and p_rol <> 'dueno' and not exists (
    select 1 from public.miembros m where m.organizacion_id = mia and m.rol = 'dueno' and m.perfil_id <> p_perfil_id
  ) then
    raise exception 'La cuenta necesita al menos un dueño' using errcode = 'check_violation', hint = 'ultimo_dueno';
  end if;
  if p_rol <> 'dueno' and coalesce(cardinality(p_sucursales), 0) = 0 then
    raise exception 'Elige al menos una sucursal' using errcode = 'check_violation', hint = 'falta_sucursal';
  end if;
  update public.miembros set rol = p_rol where organizacion_id = mia and perfil_id = p_perfil_id;
  delete from public.miembro_sucursales where perfil_id = p_perfil_id;
  if p_rol <> 'dueno' then
    -- La llave (organizacion_id, sucursal_id) rechaza una sucursal ajena.
    insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id)
    select distinct mia, p_perfil_id, x from unnest(p_sucursales) as x;
  end if;
  perform privado.registrar_auditoria(
    'equipo.asignar', 'perfil', p_perfil_id::text, jsonb_build_object('rol', p_rol)
  );
end;
$$;

-- El dueño quita a cualquiera menos al último dueño; el encargado, a reclutadores que solo trabajan
-- en sus sucursales.
create function public.quitar_miembro(p_perfil_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.mi_organizacion();
  mi_rol text := privado.mi_rol_en_organizacion();
  suyo text;
begin
  perform 1 from public.organizaciones e where e.id = mia for update;
  select m.rol into suyo from public.miembros m where m.organizacion_id = mia and m.perfil_id = p_perfil_id;
  if suyo is null or mi_rol = 'reclutador' or (mi_rol = 'encargado' and (suyo <> 'reclutador' or exists (
       select 1 from public.miembro_sucursales ms
        where ms.perfil_id = p_perfil_id and ms.sucursal_id not in (select privado.mis_sucursales())
     ))) then
    raise exception 'No puedes quitar a esa persona' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if suyo = 'dueno' and not exists (
    select 1 from public.miembros m where m.organizacion_id = mia and m.rol = 'dueno' and m.perfil_id <> p_perfil_id
  ) then
    raise exception 'La cuenta necesita al menos un dueño' using errcode = 'check_violation', hint = 'ultimo_dueno';
  end if;
  delete from public.miembros where organizacion_id = mia and perfil_id = p_perfil_id;
  perform privado.registrar_auditoria('equipo.quitar', 'perfil', p_perfil_id::text);
end;
$$;

-- Camino 5: "Mi empresa ya está registrada". Se busca por RFC y devuelve solo el nombre comercial.
create function public.pedir_acceso(p_rfc text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  e record;
begin
  if privado.rol_actual() is distinct from 'empresa' or privado.mi_organizacion() is not null then
    raise exception 'Esta cuenta no puede pedir acceso'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  select em.id, em.nombre_comercial into e
    from public.organizacion_rfc r join public.organizaciones em on em.id = r.organizacion_id
   where r.rfc = upper(btrim(p_rfc)) and r.estado = 'verificado';
  if e.id is null then
    raise exception 'No encontramos una empresa con ese RFC'
      using errcode = 'check_violation', hint = 'empresa_no_encontrada';
  end if;
  begin
    insert into public.solicitudes_acceso (organizacion_id, perfil_id) values (e.id, yo);
  exception when unique_violation then
    raise exception 'Ya tienes una solicitud pendiente' using errcode = 'unique_violation', hint = 'ya_solicitado';
  end;
  return e.nombre_comercial;
end;
$$;

create function public.resolver_acceso(
  p_id uuid,
  p_aceptar boolean,
  p_rol text default null,
  p_sucursal_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
  s public.solicitudes_acceso%rowtype;
begin
  select x.* into s from public.solicitudes_acceso x
   where x.id = p_id and x.organizacion_id = mia and x.estado = 'pendiente' for update;
  if s.id is null then
    raise exception 'No encontramos esa solicitud' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if p_aceptar then
    if p_rol is null or (p_rol = 'dueno') <> (p_sucursal_id is null) then
      raise exception 'Elige el rol y la sucursal' using errcode = 'check_violation', hint = 'falta_sucursal';
    end if;
    if exists (select 1 from public.miembros m where m.perfil_id = s.perfil_id) then
      raise exception 'Esa cuenta ya pertenece a una empresa'
        using errcode = 'check_violation', hint = 'ya_tiene_empresa';
    end if;
    insert into public.miembros (organizacion_id, perfil_id, rol) values (mia, s.perfil_id, p_rol);
    if p_sucursal_id is not null then
      insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id)
      values (mia, s.perfil_id, p_sucursal_id);
    end if;
  end if;
  update public.solicitudes_acceso
     set estado = case when p_aceptar then 'aceptada' else 'rechazada' end, resuelta_en = now()
   where id = s.id;
end;
$$;

---------------------------------------------------------------------------------------------------
-- RLS: solo lectura. Se escribe únicamente con las funciones de arriba.
---------------------------------------------------------------------------------------------------
alter table public.verificaciones enable row level security;
alter table public.seguridad_eventos enable row level security;
alter table public.invitaciones_equipo enable row level security;
alter table public.solicitudes_acceso enable row level security;

revoke all on public.verificaciones, public.seguridad_eventos, public.invitaciones_equipo,
  public.solicitudes_acceso from anon, authenticated;

-- Sin revisor_id ni actor_id: la empresa no ve quién la revisó.
grant select (id, organizacion_id, sucursal_id, rfc_id, tipo, resultado, nota, creado_en)
  on public.verificaciones to authenticated;
grant select (id, organizacion_id, sucursal_id, vacante_id, a_estado, motivo, creado_en)
  on public.seguridad_eventos to authenticated;
grant select on public.invitaciones_equipo, public.solicitudes_acceso to authenticated;

create policy "verificaciones: el dueño lee las resoluciones"
on public.verificaciones for select to authenticated
using (
  tipo = 'resolucion' and organizacion_id = (select privado.mi_organizacion())
  and (select privado.mi_rol_en_organizacion()) = 'dueno'
);
create policy "verificaciones: admin lee todas"
on public.verificaciones for select to authenticated
using ((select privado.es_admin()));

create policy "seguridad_eventos: el dueño y el encargado leen los suyos"
on public.seguridad_eventos for select to authenticated
using (
  organizacion_id = (select privado.mi_organizacion())
  and ((select privado.mi_rol_en_organizacion()) = 'dueno'
       or ((select privado.mi_rol_en_organizacion()) = 'encargado'
           and (sucursal_id is null or sucursal_id in (select privado.mis_sucursales()))))
);
create policy "seguridad_eventos: admin lee todos"
on public.seguridad_eventos for select to authenticated
using ((select privado.es_admin()));

create policy "invitaciones_equipo: el dueño lee todas y el encargado las de su sucursal"
on public.invitaciones_equipo for select to authenticated
using (
  organizacion_id = (select privado.mi_organizacion())
  and ((select privado.mi_rol_en_organizacion()) = 'dueno'
       or ((select privado.mi_rol_en_organizacion()) = 'encargado' and sucursal_id in (select privado.mis_sucursales())))
);
create policy "invitaciones_equipo: admin lee todas"
on public.invitaciones_equipo for select to authenticated
using ((select privado.es_admin()));

create policy "solicitudes_acceso: el dueño y quien la pidió"
on public.solicitudes_acceso for select to authenticated
using (
  perfil_id = (select auth.uid())
  or (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno')
);
create policy "solicitudes_acceso: admin lee todas"
on public.solicitudes_acceso for select to authenticated
using ((select privado.es_admin()));

---------------------------------------------------------------------------------------------------
-- Cierre
---------------------------------------------------------------------------------------------------
revoke all on function
  privado.exigir_dueno(), privado.exigir_admin(), privado.mover_seguridad(text, uuid, text, text)
  from public, anon, authenticated;
-- La pausa automática por reporte la hace C desde el servidor.
grant execute on function privado.mover_seguridad(text, uuid, text, text) to service_role;

revoke all on function
  public.enviar_a_verificacion(), public.resolver_verificacion(text, uuid, text, text),
  public.anotar_verificacion(uuid, text, text, text), public.cambiar_seguridad(text, uuid, text, text),
  public.solicitar_cierre(), public.cerrar_sucursal(uuid), public.confirmar_datos_anuales(),
  public.invitar_equipo(text, text, uuid), public.cancelar_invitacion_equipo(uuid),
  public.mis_invitaciones_equipo(), public.aceptar_invitacion_equipo(uuid),
  public.asignar_miembro(uuid, text, uuid[]), public.quitar_miembro(uuid), public.pedir_acceso(text),
  public.resolver_acceso(uuid, boolean, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.enviar_a_verificacion(), public.resolver_verificacion(text, uuid, text, text),
  public.anotar_verificacion(uuid, text, text, text), public.cambiar_seguridad(text, uuid, text, text),
  public.solicitar_cierre(), public.cerrar_sucursal(uuid), public.confirmar_datos_anuales(),
  public.invitar_equipo(text, text, uuid), public.cancelar_invitacion_equipo(uuid),
  public.mis_invitaciones_equipo(), public.aceptar_invitacion_equipo(uuid),
  public.asignar_miembro(uuid, text, uuid[]), public.quitar_miembro(uuid), public.pedir_acceso(text),
  public.resolver_acceso(uuid, boolean, text, uuid)
  to authenticated;
