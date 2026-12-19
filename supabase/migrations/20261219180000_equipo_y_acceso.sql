-- Parte B · Fase 1: lo que necesitan las pantallas de equipo y acceso (RF-104, RF-110, caminos 3 y
-- 5). Las funciones que invitan, asignan y quitan ya existen (20261219130000). Ver D-068.

---------------------------------------------------------------------------------------------------
-- mi_equipo: personas de la organización con su nombre y correo, que viven en tablas de C. El dueño ve
-- a todos; el encargado, a sí mismo y a quienes comparten una sucursal suya; el reclutador, a nadie.
---------------------------------------------------------------------------------------------------
create function public.mi_equipo()
returns table (perfil_id uuid, nombre text, correo text, rol text, puesto text, sucursales uuid[], soy_yo boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.perfil_id, p.nombre, u.email::text, m.rol, m.puesto,
         array(select ms.sucursal_id from public.miembro_sucursales ms where ms.perfil_id = m.perfil_id),
         m.perfil_id = auth.uid()
    from public.miembros m
    join public.perfiles p on p.id = m.perfil_id
    join auth.users u on u.id = m.perfil_id
   where m.organizacion_id = privado.mi_organizacion()
     and (privado.mi_rol_en_organizacion() = 'dueno'
          or (privado.mi_rol_en_organizacion() = 'encargado'
              and (m.perfil_id = auth.uid() or exists (
                select 1 from public.miembro_sucursales ms
                 where ms.perfil_id = m.perfil_id and ms.sucursal_id in (select privado.mis_sucursales())
              ))))
   order by case m.rol when 'dueno' then 0 when 'encargado' then 1 else 2 end, p.nombre
   limit 200
$$;

-- Quién pide entrar. Solo el dueño; con nombre y correo para que sepa si conoce a la persona.
create function public.solicitudes_de_mi_equipo()
returns table (id uuid, nombre text, correo text, creado_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, p.nombre, u.email::text, s.creado_en
    from public.solicitudes_acceso s
    join public.perfiles p on p.id = s.perfil_id
    join auth.users u on u.id = s.perfil_id
   where s.organizacion_id = privado.mi_organizacion()
     and privado.mi_rol_en_organizacion() = 'dueno'
     and s.estado = 'pendiente'
   order by s.creado_en
   limit 100
$$;

-- La última solicitud de quien pide, con el nombre comercial (nunca quién administra la cuenta).
create function public.mi_solicitud_acceso()
returns table (empresa_nombre text, estado text, creado_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.nombre_comercial, s.estado, s.creado_en
    from public.solicitudes_acceso s
    join public.organizaciones o on o.id = s.organizacion_id
   where s.perfil_id = auth.uid()
   order by s.creado_en desc
   limit 1
$$;

---------------------------------------------------------------------------------------------------
-- descartar_registro: alguien empezó a registrar una empresa que ya existe. Cada cuenta tiene una sola
-- empresa, así que para pedir acceso (o aceptar una invitación) primero quita la que dejó a medias.
-- Solo si nunca se envió a revisión, no tiene vacantes ni documentos y nadie más está en ella.
-- Pistas: sin_permiso · registro_en_uso
---------------------------------------------------------------------------------------------------
create function public.descartar_registro()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
begin
  perform 1 from public.organizaciones o where o.id = mia for update;
  if not exists (select 1 from public.organizaciones o where o.id = mia and o.estado_verificacion = 'sin_datos')
     or exists (select 1 from public.vacantes v where v.organizacion_id = mia)
     or exists (select 1 from public.miembros m where m.organizacion_id = mia and m.perfil_id <> auth.uid())
     or exists (select 1 from public.verificaciones v where v.organizacion_id = mia)
     or exists (
       select 1 from storage.objects o
        where o.bucket_id in ('constancias-fiscales', 'identificaciones') and o.name like mia::text || '/%'
     ) then
    raise exception 'Este registro ya tiene información' using errcode = 'check_violation', hint = 'registro_en_uso';
  end if;
  -- Las sucursales apuntan al RFC sin cascada: se suelta antes de borrar.
  update public.sucursales set rfc_id = null where organizacion_id = mia and rfc_id is not null;
  delete from public.organizaciones where id = mia;
  perform privado.registrar_auditoria('empresa.descartar_registro', 'empresa', mia::text);
end;
$$;

-- Descartar y pedir acceso en una sola operación: si el RFC no es de una empresa verificada, no se
-- pierde el registro a medias.
create function public.descartar_y_pedir_acceso(p_rfc text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.descartar_registro();
  return public.pedir_acceso(p_rfc);
end;
$$;

revoke all on function
  public.mi_equipo(), public.solicitudes_de_mi_equipo(), public.mi_solicitud_acceso(), public.descartar_registro(),
  public.descartar_y_pedir_acceso(text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.mi_equipo(), public.solicitudes_de_mi_equipo(), public.mi_solicitud_acceso(), public.descartar_registro(),
  public.descartar_y_pedir_acceso(text)
  to authenticated;
