-- Datos semilla de la Parte B (Fase 1). Solo datos ficticios y solo para local.
-- Contraseña de todas: prueba-inarimex-local
--   invitada@prueba.test  Irene: la invitan como encargada de Metepec (Hospital Ficticio Jardín)
--   solicita@prueba.test  Saúl: pidió entrar a Hospital Ficticio Jardín y espera a Elena
do $$
declare
  cuenta record;
begin
  for cuenta in
    select * from (values
      ('e0000000-0000-4000-8000-000000000021'::uuid, 'invitada@prueba.test', 'Irene Prueba Soto'),
      ('e0000000-0000-4000-8000-000000000022'::uuid, 'solicita@prueba.test', 'Saúl Prueba Nava')
    ) as c (id, correo, nombre)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', cuenta.id, 'authenticated', 'authenticated',
      cuenta.correo, extensions.crypt('prueba-inarimex-local', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', 'empresa'),
      jsonb_build_object('nombre', cuenta.nombre), now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), cuenta.id, cuenta.id::text, 'email',
      jsonb_build_object('sub', cuenta.id::text, 'email', cuenta.correo, 'email_verified', true),
      now(), now(), now()
    );
  end loop;
end;
$$;

insert into public.invitaciones_equipo (organizacion_id, sucursal_id, correo, rol, creada_por) values
  ('e1000000-0000-4000-8000-000000000011', 'e4000000-0000-4000-8000-000000000012',
   'invitada@prueba.test', 'encargado', 'e0000000-0000-4000-8000-000000000011');
insert into public.solicitudes_acceso (organizacion_id, perfil_id) values
  ('e1000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000022');
