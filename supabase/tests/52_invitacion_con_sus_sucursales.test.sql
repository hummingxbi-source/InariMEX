-- Parte C · el correo de invitación nombra todas las sucursales (NT-33, D-110).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(5);
delete from public.correo_outbox;

select pruebas.entrar_como(:'duena', 'empresa');
select public.invitar_equipo('una@pgtap.test', 'reclutador', :neza);
select public.invitar_equipo('varias@pgtap.test', 'reclutador', :neza, array[:metepec]::uuid[]);
select public.invitar_equipo('dueno@pgtap.test', 'dueno');
select pruebas.salir();

select is((select datos -> 'sucursales' from public.correo_outbox where correo = 'una@pgtap.test'),
  '["Neza"]'::jsonb, 'con una, esa');
select is((select datos -> 'sucursales' from public.correo_outbox where correo = 'varias@pgtap.test'),
  '["Metepec", "Neza"]'::jsonb, 'con varias, todas');
select is((select datos ->> 'sucursal' from public.correo_outbox where correo = 'varias@pgtap.test'),
  'Neza', 'la primera sigue aparte, para el Worker anterior');
select is((select datos -> 'sucursales' from public.correo_outbox where correo = 'dueno@pgtap.test'),
  'null'::jsonb, 'al dueño no se le nombra ninguna: ve todas');

-- Aunque alguien escriba el id de otra empresa directo en la tabla, su nombre no sale en el correo.
insert into public.invitaciones_equipo (organizacion_id, sucursal_id, sucursales_extra, correo, rol)
select :org, :neza, array_agg(s.id), 'ajena@pgtap.test', 'reclutador'
  from public.sucursales s where s.organizacion_id = :otra;
select is((select datos -> 'sucursales' from public.correo_outbox where correo = 'ajena@pgtap.test'),
  '["Neza"]'::jsonb, 'una sucursal ajena no se nombra');
select * from finish();
rollback;
