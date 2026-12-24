-- Parte C · ver y cerrar mis dispositivos (RF-06, D-124).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(14);
\set s1 '''a0000000-0000-4000-8000-000000000001'''
\set s2 '''a0000000-0000-4000-8000-000000000002'''
\set s3 '''a0000000-0000-4000-8000-000000000003'''
\set vieja '''a0000000-0000-4000-8000-000000000004'''
\set de_bety '''a0000000-0000-4000-8000-000000000005'''
delete from auth.sessions where user_id in (:'ana', :'bety');
insert into auth.sessions (id, user_id, created_at, updated_at) values
  (:s1, :'ana', now(), now()), (:s2, :'ana', now() - interval '2 days', now()),
  (:s3, :'ana', now() - interval '3 days', now()), (:vieja, :'ana', now() - interval '31 days', now()),
  (:de_bety, :'bety', now(), now());

-- Entrar con una sesión en particular
create function pruebas.con_sesion(p_id uuid, p_sesion uuid) returns void language plpgsql as $$
begin
  perform pruebas.entrar_como(p_id, 'candidato');
  perform set_config('request.jwt.claims',
    (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('session_id', p_sesion))::text, true);
end $$;

select pruebas.con_sesion(:'ana', :s2);
select public.registrar_dispositivo(repeat('b', 64), 'Firefox en Windows');
select pruebas.salir();
select pruebas.con_sesion(:'ana', :s1);
select public.registrar_dispositivo(repeat('a', 64), 'Chrome en Android');
select results_eq('select id, nombre, actual from public.mis_sesiones()',
  $$ values ('a0000000-0000-4000-8000-000000000001'::uuid, 'Chrome en Android', true),
            ('a0000000-0000-4000-8000-000000000002'::uuid, 'Firefox en Windows', false),
            ('a0000000-0000-4000-8000-000000000003'::uuid, null, false) $$,
  've las suyas, la actual primero, y no la que ya venció');

select is(public.cerrar_mis_sesiones(:de_bety), 0, 'no cierra la de otra persona');
select is(public.cerrar_mis_sesiones(:s1), 0, 'ni la que está usando');
select is(public.cerrar_mis_sesiones(:s2), 1, 'cierra una suya');
select pruebas.salir();
select is((select count(*)::int from auth.sessions where user_id = :'bety'), 1, 'la de Bety sigue');
select is((select count(*)::int from auth.sessions where id = :s2), 0, 'la cerrada ya no existe');

select pruebas.con_sesion(:'ana', :s1);
select is(public.cerrar_mis_sesiones(), 2, 'sin decir cuál, cierra las demás');
select results_eq('select id from public.mis_sesiones()', $$ values ('a0000000-0000-4000-8000-000000000001'::uuid) $$, 'queda la actual');
select is(public.cerrar_mis_sesiones(), 0, 'no queda nada que cerrar');
select pruebas.salir();
select is((select string_agg(detalle ->> 'cuantas', ',' order by detalle ->> 'cuantas') from public.auditoria
            where accion = 'cuenta.sesiones_cerradas' and recurso_id = :'ana'), '1,2', 'queda en la bitácora solo si cerró algo');

select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista('select public.cerrar_mis_sesiones()'), 'sin_permiso', 'sin saber cuál es la actual no cierra nada');
select pruebas.salir();

-- Volver a entrar en el mismo navegador
insert into auth.sessions (id, user_id, created_at, updated_at) values (:s2, :'ana', now(), now());
select pruebas.con_sesion(:'ana', :s2);
select public.registrar_dispositivo(repeat('a', 64), 'Chrome en Android');
select pruebas.salir();
select is((select string_agg(id::text, ',') from auth.sessions where user_id = :'ana'), :s2, 'cierra la sesión que ese navegador dejó atrás');
select is((select count(*)::int from auth.sessions where user_id = :'bety'), 1, 'sin tocar las de otra cuenta');

select ok(not has_function_privilege('anon', 'public.mis_sesiones()', 'execute')
  and not has_function_privilege('anon', 'public.cerrar_mis_sesiones(uuid)', 'execute'), 'el visitante no entra');

select * from finish();
rollback;
