begin;
\ir _apoyo.psql
select plan(14);

-- Simula lo que hace Supabase Auth en signUp: inserta la cuenta con lo que mandó el servidor.
create function pruebas.registrar(p_correo text, p_app jsonb, p_usuario jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
  values (nuevo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_correo, p_app, p_usuario);
  return nuevo;
end;
$$;

select pruebas.registrar(
  'cande@pgtap.test',
  '{"provider": "email"}',
  '{"rol_solicitado": "candidato", "nombre": "  Cande Prueba  ",
    "consentimientos": {"aviso_privacidad": "2026-12-01", "terminos": "2026-12-01",
                        "mayoria_de_edad": "2026-12-01", "otra_cosa": "2026-12-01"}}'
) as cande \gset
select pruebas.registrar('emp@pgtap.test', '{}', '{"rol_solicitado": "empresa"}') as emp \gset
select pruebas.registrar('colado@pgtap.test', '{}', '{"rol_solicitado": "admin"}') as colado \gset
select pruebas.registrar('raro@pgtap.test', '{}', '{"rol_solicitado": "superusuario"}') as raro \gset
select pruebas.registrar(
  'invitado@pgtap.test', '{"rol": "admin"}', '{"rol_solicitado": "candidato"}'
) as invitado \gset

-- El rol pedido se copia a app_metadata solo si es candidato o empresa.
select is((select raw_app_meta_data ->> 'rol' from auth.users where id = :'cande'), 'candidato', 'candidato recibe su rol');
select is((select raw_app_meta_data ->> 'provider' from auth.users where id = :'cande'), 'email', 'conserva lo demás de app_metadata');
select is((select raw_app_meta_data ->> 'rol' from auth.users where id = :'emp'), 'empresa', 'empresa recibe su rol');
select is((select raw_app_meta_data ->> 'rol' from auth.users where id = :'colado'), null, 'nadie se registra como admin');
select is((select raw_app_meta_data ->> 'rol' from auth.users where id = :'raro'), null, 'un rol desconocido se ignora');
select is((select raw_app_meta_data ->> 'rol' from auth.users where id = :'invitado'), 'admin', 'no pisa un rol que ya puso el servidor');

-- El perfil nace con el nombre limpio; sin rol no hay perfil.
select is((select nombre from public.perfiles where id = :'cande'), 'Cande Prueba', 'perfil con el nombre del registro');
select is((select count(*)::int from public.perfiles where id = :'colado'), 0, 'sin rol no hay perfil');

-- Cambiar user_metadata después no cambia el rol.
update auth.users set raw_user_meta_data = '{"rol_solicitado": "empresa"}' where id = :'cande';
select is((select raw_app_meta_data ->> 'rol' from auth.users where id = :'cande'), 'candidato', 'el rol no cambia después');

-- Consentimientos: solo documentos conocidos, con su versión.
select results_eq(
  format($$ select documento, version from public.consentimientos where usuario_id = %L order by documento $$, :'cande'),
  $$ values ('aviso_privacidad', '2026-12-01'), ('mayoria_de_edad', '2026-12-01'), ('terminos', '2026-12-01') $$,
  'guarda los tres consentimientos y descarta lo desconocido'
);

-- Cada quien ve solo los suyos y nadie los puede escribir ni borrar.
select pruebas.entrar_como(:'emp', 'empresa');
select is_empty('select 1 from public.consentimientos', 'la empresa no ve consentimientos ajenos');
select throws_ok(
  format($$ insert into public.consentimientos (usuario_id, documento, version) values (%L, 'terminos', '2026-12-01') $$, :'emp'),
  '42501', null, 'nadie inserta consentimientos a mano'
);
select pruebas.salir();

select pruebas.entrar_como(:'cande', 'candidato');
select is((select count(*)::int from public.consentimientos), 3, 'la candidata ve los suyos');
select throws_ok($$ delete from public.consentimientos $$, '42501', null, 'no puede borrar su consentimiento');
select pruebas.salir();

select * from finish();
rollback;
