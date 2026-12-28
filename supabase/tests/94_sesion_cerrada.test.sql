-- Parte C · una sesión cerrada deja de servir al momento (RF-06, D-165).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(9);
\set s1 '''a0000000-0000-4000-8000-000000000001'''
\set s2 '''a0000000-0000-4000-8000-000000000002'''
\set vencida '''a0000000-0000-4000-8000-000000000003'''
\set de_bety '''a0000000-0000-4000-8000-000000000004'''
insert into auth.sessions (id, user_id, created_at, updated_at, not_after) values
  (:s1, :'ana', now(), now(), null), (:s2, :'ana', now(), now(), null),
  (:vencida, :'ana', now(), now(), now() - interval '1 minute'), (:de_bety, :'bety', now(), now(), null);

/** Lo que contesta la revisión de cada petición con ese token. */
create function pruebas.al_pedir(p_id uuid, p_sesion text) returns text language plpgsql as $$
declare v_pista text;
begin
  perform pruebas.entrar_como(p_id, 'candidato');
  perform set_config('request.jwt.claims',
    (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('session_id', p_sesion))::text, true);
  v_pista := pruebas.pista('select public.revisar_cuenta_activa()');
  perform pruebas.salir();
  return v_pista;
end $$;

select is(pruebas.al_pedir(:'ana', :s1), 'bien', 'con su sesión abierta, pasa');
select is(pruebas.al_pedir(:'ana', :s2), 'bien', 'en su otro dispositivo también');
select is(pruebas.al_pedir(:'ana', :vencida), 'sesion_cerrada', 'una vencida, no');
select is(pruebas.al_pedir(:'ana', :de_bety), 'sesion_cerrada', 'con la sesión de otra persona, no');
select is(pruebas.al_pedir(:'ana', null), 'sesion_cerrada', 'sin decir cuál sesión, no');
delete from auth.sessions where id = :s2;
select is(pruebas.al_pedir(:'ana', :s2), 'sesion_cerrada', 'cerrada, deja de servir al momento');
select is(pruebas.al_pedir(:'ana', :s1), 'bien', 'y la otra sigue');

set local role anon;
select is(pruebas.pista('select public.revisar_cuenta_activa()'), 'bien', 'sin cuenta no se revisa');
reset role;
select ok(not has_function_privilege('anon', 'privado.sesion_abierta()', 'execute'), 'nadie sin cuenta pregunta');

select * from finish();
rollback;
