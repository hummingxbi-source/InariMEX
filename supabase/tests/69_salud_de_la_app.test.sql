-- Parte C · velocidad y errores reales (RNF-10, RNF-53, D-126).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(15);
delete from public.medidas_web where true;
delete from public.errores_app where true;
delete from public.correo_outbox where true;
delete from public.correos_bloqueados where true;

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(public.salud_admin() -> 'velocidad' -> 0, '{"que": "LCP", "p75": null, "cuantas": 0}'::jsonb, 'sin medidas no inventa un número');
select pruebas.salir();

-- 12 visitas a "lenta": 9 de 3 s y 3 de 9 s. 12 a "rapida", de 1 s.
set local role service_role;
select public.anotar_medicion('lenta', '[{"que": "LCP", "valor": 3000}]') from generate_series(1, 9);
select public.anotar_medicion('lenta', '[{"que": "LCP", "valor": 9000}]') from generate_series(1, 3);
select public.anotar_medicion('rapida', '[{"que": "LCP", "valor": 1000}, {"que": "INP", "valor": 0}, {"que": "CLS", "valor": 0.083}]') from generate_series(1, 12);
select public.anotar_medicion('de-uno', '[{"que": "LCP", "valor": 999999}]');
select public.anotar_medicion('lenta', '[]', 'x is undefined', '/assets/a.js:1:2');
select public.anotar_medicion('lenta', '[]', 'x is undefined', '/assets/b.js:1:2');
select public.anotar_medicion('rapida', '[]', 'x is undefined');
reset role;
select is((select count(*)::int from public.medidas_web), 6, 'guarda conteos, no un renglón por visita');
select is((select tramo::int from public.medidas_web where ruta = 'de-uno'), 100, 'lo exagerado cae en el último tramo');

select privado.encolar_correo('cuenta_cambiada', :'ana', null, '{"que": "activo", "motivo": "x"}');
select privado.encolar_correo('cuenta_cambiada', :'bety', null, '{"que": "activo", "motivo": "x"}');
update public.correo_outbox set enviar_desde = now() - interval '1 hour' where perfil_id = :'ana';
update public.correo_outbox set estado = 'fallido', ultimo_error = 'rebote', terminado_en = now() where perfil_id = :'bety';

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.salud_admin() as s \gset
select pruebas.salir();
select is(:'s'::jsonb -> 'velocidad' -> 0, '{"que": "LCP", "p75": 3000, "cuantas": 25}'::jsonb, 'percentil 75 del LCP');
select is(:'s'::jsonb -> 'velocidad' -> 1 ->> 'p75', '20', 'del INP');
select is(:'s'::jsonb -> 'velocidad' -> 2 ->> 'p75', '0.09', 'y del CLS');
select is(:'s'::jsonb -> 'lentas', '[{"ruta": "lenta", "p75": 3000, "cuantas": 12}]'::jsonb, 'solo las lentas con 10 visitas o más');
select is((select string_agg(concat_ws(':', e ->> 'ruta', e ->> 'cuantos', e ->> 'donde'), ',' order by e ->> 'ruta')
             from jsonb_array_elements(:'s'::jsonb -> 'errores') e), 'lenta:2:/assets/b.js:1:2,rapida:1', 'el mismo error se cuenta');
select is(:'s'::jsonb -> 'correos', '{"atrasados": 1, "fallidos": [{"motivo": "rebote", "cuantos": 1}], "bloqueados": 0}'::jsonb, 'correos atrasados y fallidos');

-- Topes
set local role service_role;
select public.anotar_medicion('r' || n, '[{"que": "LCP", "valor": 1}]', 'error ' || n) from generate_series(1, 320) n;
reset role;
select ok((select count(distinct ruta) from public.medidas_web) <= 201, 'nadie llena la tabla de pantallas inventadas');
select is((select count(*)::int from public.errores_app), 300, 'ni la de errores');
update public.medidas_web set dia = dia - 28;
update public.errores_app set ultima_vez = now() - interval '31 days';
set local role service_role;
select public.anotar_medicion('hoy', '[{"que": "LCP", "valor": 1}]');
reset role;
select is((select (select count(*) from public.medidas_web) || ',' || (select count(*) from public.errores_app)), '1,0', 'lo viejo se borra');

-- Permisos
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select throws_ok('select public.salud_admin()', '42501', null, 'pide el segundo factor');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select throws_ok('select public.salud_admin()', '42501', null, 'una empresa no la ve');
select throws_ok($$ select public.anotar_medicion('x', '[]') $$, '42501', null, 'ni anota directo en la base');
select pruebas.salir();

select * from finish();
rollback;
