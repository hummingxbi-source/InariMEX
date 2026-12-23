-- Parte C: buscar, suspender, reactivar y borrar cuentas desde el panel (RF-81). Ver D-092.

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada'
));

---------------------------------------------------------------------------------------------------
-- Una cuenta suspendida se queda fuera al momento. Supabase Auth ya no la deja entrar ni renovar,
-- pero el token que tenía dura hasta una hora: PostgREST llama a esta función antes de cada
-- petición y la rechaza con 401. Vive en public porque anon no entra a privado, y corre
-- con los permisos de quien llama: cada quien puede leer su propio perfil.
---------------------------------------------------------------------------------------------------
create function public.revisar_cuenta_activa()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  if exists (select 1 from public.perfiles p where p.id = auth.uid() and p.estado = 'suspendido') then
    raise exception 'Cuenta suspendida' using errcode = 'PT401', hint = 'cuenta_suspendida';
  end if;
end;
$$;
revoke all on function public.revisar_cuenta_activa() from public;
grant execute on function public.revisar_cuenta_activa() to anon, authenticated, service_role;
alter role authenticator set pgrst.db_pre_request = 'public.revisar_cuenta_activa';
notify pgrst, 'reload config';

---------------------------------------------------------------------------------------------------
-- Buscar y ver
---------------------------------------------------------------------------------------------------

-- Por parte del nombre o del correo. Sin texto, las suspendidas. Los administradores no salen aquí.
create function public.buscar_cuentas(p_texto text default null)
returns table (id uuid, nombre text, correo text, rol public.rol_usuario, estado text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  patron text := '%' || replace(replace(replace(btrim(p_texto), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform privado.exigir_admin();
  return query
    select p.id, p.nombre, u.email::text, p.rol, p.estado
      from public.perfiles p join auth.users u on u.id = p.id
     where p.rol in ('candidato', 'empresa')
       and case when p_texto is null then p.estado = 'suspendido'
                else p.nombre ilike patron or u.email ilike patron end
     order by p.nombre nulls last, u.email
     limit 50;
end;
$$;

create function privado.es_unico_dueno(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.miembros m
     where m.perfil_id = p_id and m.rol = 'dueno' and not exists (
       select 1 from public.miembros otro
        where otro.organizacion_id = m.organizacion_id and otro.rol = 'dueno' and otro.perfil_id <> m.perfil_id
     )
  )
$$;

-- Lo necesario para decidir. No trae el CV ni el celular.
create function public.ver_cuenta(p_id uuid)
returns table (
  id uuid, nombre text, correo text, rol public.rol_usuario, estado text, creada_en timestamptz,
  correo_confirmado boolean, ultima_entrada timestamptz, postulaciones int,
  empresa_id uuid, empresa text, puesto_en_equipo text, unico_dueno boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select p.id, p.nombre, u.email::text, p.rol, p.estado, p.creado_en,
           u.email_confirmed_at is not null, u.last_sign_in_at,
           (select count(*)::int from public.postulaciones x where x.candidato_id = p.id),
           o.id, o.nombre_comercial, m.rol, privado.es_unico_dueno(p.id)
      from public.perfiles p
      join auth.users u on u.id = p.id
      left join public.miembros m on m.perfil_id = p.id
      left join public.organizaciones o on o.id = m.organizacion_id
     where p.id = p_id and p.rol in ('candidato', 'empresa')
     limit 1;
end;
$$;

---------------------------------------------------------------------------------------------------
-- Suspender y reactivar. El motivo queda en la bitácora, que es también el historial de la cuenta.
---------------------------------------------------------------------------------------------------
create function public.cambiar_estado_cuenta(p_id uuid, p_estado text, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := nullif(btrim(p_motivo), '');
  ref text := 'cuenta:' || p_id;
begin
  perform privado.exigir_admin();
  if v_motivo is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  update public.perfiles p set estado = p_estado, actualizado_en = now()
   where p.id = p_id and p.rol in ('candidato', 'empresa') and p.estado <> p_estado;
  if not found then
    raise exception 'La cuenta no existe o ya está así' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  update auth.users u
     set banned_until = case when p_estado = 'suspendido' then now() + interval '100 years' end
   where u.id = p_id;
  if p_estado = 'suspendido' then
    delete from auth.sessions s where s.user_id = p_id;
  end if;

  perform privado.registrar_auditoria('cuenta.estado', 'perfil', p_id::text,
    jsonb_build_object('estado', p_estado, 'motivo', v_motivo));
  -- Si se suspendió y se reactivó antes de que saliera el correo, solo llega lo último.
  perform privado.cancelar_correos(ref);
  perform privado.encolar_correo('cuenta_cambiada', p_id, null,
    jsonb_build_object('que', p_estado, 'motivo', v_motivo), ref);
end;
$$;

---------------------------------------------------------------------------------------------------
-- Borrar: lo mismo que hace borrar_mi_cuenta (D-084), que ahora comparte esta función.
---------------------------------------------------------------------------------------------------
create function privado.eliminar_cuenta(p_id uuid, p_detalle jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  su_correo text;
begin
  select lower(u.email) into su_correo from auth.users u where u.id = p_id;

  -- Mismo candado que quitar_miembro: dos dueños que se van a la vez no dejan sola a la empresa.
  perform 1 from public.organizaciones o
    join public.miembros m on m.organizacion_id = o.id
   where m.perfil_id = p_id for update of o;
  if privado.es_unico_dueno(p_id) then
    raise exception 'La empresa necesita al menos un dueño' using errcode = 'check_violation', hint = 'ultimo_dueno';
  end if;

  if exists (
    select 1 from storage.objects f where f.bucket_id = 'fotos-candidatos' and f.name like p_id::text || '/%'
  ) then
    raise exception 'La foto no se ha borrado' using errcode = 'check_violation', hint = 'foto_sin_borrar';
  end if;

  perform privado.registrar_auditoria('cuenta.borrar', 'perfil', p_id::text, p_detalle);

  -- Lo que guarda sus datos sin depender de la cuenta. Lo demás se va en cascada.
  delete from public.headhunting_ternas t where t.candidato_id = p_id;
  delete from public.invitaciones_equipo i where i.correo = su_correo;
  delete from public.correo_outbox c where lower(c.correo) = su_correo;
  delete from auth.users u where u.id = p_id;
end;
$$;

create or replace function public.puedo_borrar_mi_cuenta()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when privado.es_unico_dueno(auth.uid()) then 'unico_dueno' else 'si' end
$$;

create or replace function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users u where u.id = auth.uid())
     or coalesce(privado.rol_actual()::text, '') not in ('candidato', 'empresa') then
    raise exception 'No puedes borrar esta cuenta' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  perform privado.eliminar_cuenta(auth.uid(), '{}');
end;
$$;

-- El aviso sale a su correo, que se borra de la cola a los 30 días como los demás.
create function public.borrar_cuenta(p_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := nullif(btrim(p_motivo), '');
  su_correo text;
begin
  perform privado.exigir_admin();
  if v_motivo is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  select u.email into su_correo
    from public.perfiles p join auth.users u on u.id = p.id
   where p.id = p_id and p.rol in ('candidato', 'empresa');
  if su_correo is null then
    raise exception 'La cuenta ya no existe' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  perform privado.eliminar_cuenta(p_id, jsonb_build_object('motivo', v_motivo));
  perform privado.encolar_correo('cuenta_cambiada', null, su_correo,
    jsonb_build_object('que', 'borrada', 'motivo', v_motivo));
end;
$$;

create policy "fotos-candidatos: admin borra la de una cuenta"
on storage.objects for delete to authenticated
using (bucket_id = 'fotos-candidatos' and (select privado.es_admin()));

---------------------------------------------------------------------------------------------------
-- A una cuenta suspendida no se le escribe "entra a ver": no puede.
---------------------------------------------------------------------------------------------------
create or replace function public.tomar_correos(p_limite integer default 20)
returns table (id uuid, tipo text, correo text, datos jsonb, baja uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.correo_outbox c where c.terminado_en < now() - interval '30 days';
  -- Un aviso de hace días confunde más de lo que ayuda (por ejemplo, si el envío estuvo apagado).
  update public.correo_outbox c
     set estado = 'fallido', terminado_en = now(),
         ultimo_error = case when c.intentos >= 6 then coalesce(c.ultimo_error, 'sin_respuesta') else 'caducado' end
   where c.estado in ('pendiente', 'enviando') and c.enviar_desde <= now()
     and (c.intentos >= 6 or c.enviar_desde < now() - interval '3 days');
  update public.correo_outbox c
     set estado = 'cancelado', terminado_en = now()
    from public.perfiles p
   where p.id = c.perfil_id and p.estado = 'suspendido'
     and c.estado = 'pendiente' and c.enviar_desde <= now() and c.tipo <> 'cuenta_cambiada';

  return query
  with lote as (
    select c.id from public.correo_outbox c
     where c.estado in ('pendiente', 'enviando') and c.enviar_desde <= now()
     order by c.enviar_desde
     limit least(greatest(p_limite, 1), 50)
     for update skip locked
  ), tomados as (
    update public.correo_outbox c
       set estado = 'enviando', intentos = c.intentos + 1, enviar_desde = now() + interval '10 minutes'
      from lote where c.id = lote.id
    returning c.id, c.tipo, c.perfil_id, c.correo, c.datos
  )
  select t.id, t.tipo, coalesce(t.correo, u.email::text), t.datos, p.baja
    from tomados t
    left join auth.users u on u.id = t.perfil_id
    left join public.preferencias_aviso p
      on p.perfil_id = t.perfil_id and p.categoria = privado.categoria_de_correo(t.tipo);
end;
$$;

revoke all on function
  privado.es_unico_dueno(uuid), privado.eliminar_cuenta(uuid, jsonb), public.buscar_cuentas(text),
  public.ver_cuenta(uuid), public.cambiar_estado_cuenta(uuid, text, text), public.borrar_cuenta(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.buscar_cuentas(text), public.ver_cuenta(uuid),
  public.cambiar_estado_cuenta(uuid, text, text), public.borrar_cuenta(uuid, text)
  to authenticated;
