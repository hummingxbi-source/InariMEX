-- Parte C: avisar a la persona cuando cambia su contraseña (RF-06). Ver D-119.
-- Va en la base y no en la pantalla para cubrir todos los caminos: desde su cuenta y con el enlace
-- de "Olvidé mi contraseña". Si no fue la persona, el correo es la única forma en que se entera.

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado'
));

create function privado.avisar_contrasena_cambiada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Quien hace el cambio es Supabase Auth, así que la bitácora no tiene a la persona como autora.
  perform privado.registrar_auditoria('cuenta.contrasena', 'perfil', new.id::text);
  perform privado.encolar_correo(
    'acceso_cambiado', new.id, null, jsonb_build_object('que', 'contrasena'), 'contrasena:' || new.id
  );
  return null;
end;
$$;
revoke all on function privado.avisar_contrasena_cambiada() from public, anon, authenticated, service_role;

create trigger avisar_contrasena_cambiada
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password
        and coalesce(old.encrypted_password, '') <> '' and old.email_confirmed_at is not null)
  execute function privado.avisar_contrasena_cambiada();
