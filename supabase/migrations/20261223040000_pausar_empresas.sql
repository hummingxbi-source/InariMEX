-- Parte C: pausar, suspender y reactivar empresas desde el panel (EMPRESA-CIERRE 3.3, NT-35). Ver D-088.
-- cambiar_seguridad ya existía; aquí se cierra el paso a administradores dados de baja y se avisa a la empresa.

-- Antes bastaba el rol escrito en la sesión, que sigue vigente hasta que vence (1 hora) aunque la cuenta
-- se borre o se le quite el rol. Ahora también se revisa la cuenta.
create or replace function privado.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    privado.rol_actual() = 'admin' and auth.jwt() ->> 'aal' = 'aal2'
    and exists (
      select 1 from auth.users u
       where u.id = auth.uid() and u.raw_app_meta_data ->> 'rol' = 'admin'
         and (u.banned_until is null or u.banned_until < now())
    ),
    false
  )
$$;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada'
));

-- NT-35: a los dueños y a los encargados de lo que se pausó, con el motivo. El cierre lo pide el dueño:
-- no se le avisa.
create function privado.avisar_seguridad()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ref text := 'seguridad:' || coalesce(new.vacante_id, new.sucursal_id, new.organizacion_id);
  donde uuid := new.sucursal_id;
begin
  -- Si se pausó y se reactivó antes de que saliera el correo, solo llega lo último.
  perform privado.cancelar_correos(ref);
  perform privado.encolar_correo(
    'seguridad_cambiada', m.perfil_id, null,
    jsonb_build_object(
      'empresa', o.nombre_comercial,
      'que', case when new.vacante_id is not null then 'vacante'
                  when new.sucursal_id is not null then 'sucursal' else 'empresa' end,
      'nombre', case when new.vacante_id is not null then (select v.titulo from public.vacantes v where v.id = new.vacante_id)
                     when new.sucursal_id is not null then
                       (select coalesce(s.nombre_propio, s.nombre_corto) from public.sucursales s where s.id = new.sucursal_id) end,
      'estado', new.a_estado,
      'motivo', new.motivo
    ),
    ref
  )
    from public.miembros m
    join public.organizaciones o on o.id = m.organizacion_id
   where m.organizacion_id = new.organizacion_id
     and (m.rol = 'dueno' or (m.rol = 'encargado' and (donde is null or exists (
       select 1 from public.miembro_sucursales ms where ms.perfil_id = m.perfil_id and ms.sucursal_id = donde))));
  return null;
end;
$$;

create trigger avisar_seguridad
  after insert on public.seguridad_eventos
  for each row when (new.a_estado in ('normal', 'pausada', 'suspendida'))
  execute function privado.avisar_seguridad();

revoke all on function privado.avisar_seguridad() from public, anon, authenticated, service_role;
