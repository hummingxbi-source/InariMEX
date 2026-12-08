-- Datos semilla de la Parte C. Solo datos ficticios y solo para local (`supabase db reset`).
-- Nunca se cargan en staging ni en producción. Cada parte agrega su archivo:
-- 10_candidato.sql (A), 20_empresa.sql (B).
--
-- Cuentas de prueba (contraseña de todas: prueba-inarimex-local):
--   candidata@prueba.test  rol candidato
--   empresa@prueba.test    rol empresa
--   admin@prueba.test      rol admin (le falta el segundo factor, así que no actúa como admin)

do $$
declare
  cuenta record;
begin
  for cuenta in
    select * from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 'candidata@prueba.test', 'candidato'),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'empresa@prueba.test', 'empresa'),
      ('33333333-3333-4333-8333-333333333333'::uuid, 'admin@prueba.test', 'admin')
    ) as c (id, correo, rol)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', cuenta.id, 'authenticated', 'authenticated',
      cuenta.correo, extensions.crypt('prueba-inarimex-local', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', cuenta.rol),
      '{}'::jsonb, now(), now(), '', '', '', ''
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
