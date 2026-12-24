-- Parte C: avisar al correo anterior cuando una cuenta cambia de correo (RF-06). Ver D-120.
-- Va a la dirección vieja a propósito: es la única que puede reclamar si no fue la persona.

create function privado.avisar_correo_cambiado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Sin las direcciones: la bitácora no guarda datos personales.
  perform privado.registrar_auditoria('cuenta.correo', 'perfil', new.id::text);
  perform privado.encolar_correo('acceso_cambiado', null, lower(old.email), jsonb_build_object('que', 'correo'));
  return null;
end;
$$;
revoke all on function privado.avisar_correo_cambiado() from public, anon, authenticated, service_role;

create trigger avisar_correo_cambiado
  after update of email on auth.users
  for each row
  when (lower(old.email) is distinct from lower(new.email) and old.email <> ''
        and old.email_confirmed_at is not null)
  execute function privado.avisar_correo_cambiado();
