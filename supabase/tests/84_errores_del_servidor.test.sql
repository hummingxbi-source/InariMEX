-- Parte C · los errores del servidor, junto a los del navegador (RNF-53, D-150).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(9);
delete from public.errores_app where true;

set local role service_role;
select public.anotar_error_servidor('/empresa', 'empresa_planes_fallo') from generate_series(1, 3);
select public.anotar_medicion('/empresa', '[]', 'empresa_planes_fallo');
reset role;

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.salud_admin() as s \gset
select pruebas.salir();
select is(jsonb_array_length(:'s'::jsonb -> 'errores_servidor'), 1, 'el mismo error se cuenta, no se repite');
select is(:'s'::jsonb -> 'errores_servidor' -> 0 ->> 'cuantos', '3', 'y lleva la cuenta');
select is(:'s'::jsonb -> 'errores' -> 0 ->> 'cuantos', '1', 'el del navegador va aparte, aunque diga lo mismo');

-- Topes separados
set local role service_role;
select public.anotar_medicion('r' || n, '[]', 'inventado ' || n) from generate_series(1, 320) n;
select public.anotar_error_servidor('/admin', 'de verdad');
reset role;
select is((select count(*)::int from public.errores_app where origen = 'navegador'), 300, 'los del navegador tienen tope');
select ok(exists (select 1 from public.errores_app where origen = 'servidor' and texto = 'de verdad'), 'y no dejan fuera a los del servidor');
set local role service_role;
select public.anotar_error_servidor('/x', 'falla ' || n) from generate_series(1, 320) n;
reset role;
select is((select count(*)::int from public.errores_app where origen = 'servidor'), 300, 'los del servidor también tienen tope');

update public.errores_app set ultima_vez = now() - interval '31 days';
set local role service_role;
select public.anotar_error_servidor('/hoy', 'nuevo');
reset role;
select is((select count(*)::int from public.errores_app), 1, 'lo viejo se borra');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select throws_ok($$ select public.anotar_error_servidor('/x', 'y') $$, '42501', null, 'nadie los anota desde una sesión');
select throws_ok($$ select * from public.errores_app $$, '42501', null, 'ni lee la tabla directo');
select pruebas.salir();
select * from finish();
rollback;
