-- Parte C · aviso de dispositivo nuevo (NT-20, D-123).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(12);
delete from public.correo_outbox where true;
\set uno 'repeat(''a'', 64)'
\set dos 'repeat(''b'', 64)'

select pruebas.entrar_como(:'ana', 'candidato');
select public.registrar_dispositivo(:uno, 'Chrome en Android');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox), 0, 'la primera vez no avisa');

select pruebas.entrar_como(:'ana', 'candidato');
select public.registrar_dispositivo(:uno, 'Chrome en Android');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox), 0, 'el mismo dispositivo no avisa');

select pruebas.entrar_como(:'ana', 'candidato');
select public.registrar_dispositivo(:dos, 'Firefox en Windows');
select pruebas.salir();
select is((select string_agg(tipo || ':' || (datos ->> 'dispositivo'), ',') from public.correo_outbox where perfil_id = :'ana'),
  'acceso_nuevo:Firefox en Windows', 'uno nuevo sí');
select is((select count(*)::int from public.avisos where perfil_id = :'ana' and tipo = 'acceso_nuevo'), 1, 'también en la app');
select is((select count(*)::int from public.auditoria where accion = 'cuenta.dispositivo_nuevo' and recurso_id = :'ana'), 1, 'y en la bitácora');

select pruebas.entrar_como(:'bety', 'candidato');
select public.registrar_dispositivo(:uno, 'Chrome en Android');
select throws_ok('select * from public.dispositivos', '42501', null, 'nadie lee la tabla');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox), 1, 'una computadora compartida no mezcla cuentas');

select pruebas.entrar_como(:'ana', 'candidato');
select public.registrar_dispositivo(lpad(n::text, 64, '0'), 'Un navegador') from generate_series(1, 9) n;
select ok(public.mis_datos()::text like '%Firefox en Windows%', 'sale en la descarga de sus datos');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox where perfil_id = :'ana'), 5, 'máximo 5 correos al día');

update public.dispositivos set visto_en = now() - interval '13 months' where perfil_id = :'ana' and huella = :uno;
select pruebas.entrar_como(:'ana', 'candidato');
select public.registrar_dispositivo(:dos, 'Firefox en Windows');
select pruebas.salir();
select is((select count(*)::int from public.dispositivos where perfil_id = :'ana' and huella = :uno), 0, 'se olvida al año sin usarse');

select ok(not has_function_privilege('anon', 'public.registrar_dispositivo(text, text)', 'execute'), 'el visitante no registra');
delete from auth.users where id = :'ana';
select is((select count(*)::int from public.dispositivos where perfil_id = :'ana'), 0, 'se van con la cuenta');

select * from finish();
rollback;
