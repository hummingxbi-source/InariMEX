-- Parte B · Rediseño del registro (D-073): la organización nace sin municipio.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

select pruebas.entrar_como(:'nuevo', 'empresa');
select is(pruebas.pista($$ insert into public.organizaciones (id, nombre_comercial, sector)
  values ('f0000000-0000-4000-8000-000000000029', 'Fonda Sin Municipio', 'restaurantes') $$), 'bien',
  'una empresa se crea sin municipio');
select is((select count(*)::int from public.sucursales
  where organizacion_id = 'f0000000-0000-4000-8000-000000000029' and municipio is null), 1,
  'y su primera sucursal espera su domicilio');
select pruebas.salir();

select * from finish();
rollback;
