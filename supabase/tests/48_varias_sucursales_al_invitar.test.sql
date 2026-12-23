-- Parte B · D-103: invitar y aceptar en varias sucursales a la vez.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- La dueña invita a un reclutador para Neza y Metepec.
select pruebas.entrar_como(:'duena', 'empresa');
select public.invitar_equipo('fase0-nuevo@pgtap.test', 'reclutador', :neza, array[:metepec, :neza]::uuid[]) as inv \gset
select is((select sucursales_extra from public.invitaciones_equipo where id = :'inv'), array[:metepec]::uuid[],
  'guarda la segunda sucursal sin repetir la primera');
select is(pruebas.pista(format($$ select public.invitar_equipo('x@pgtap.test', 'dueno', null, array[%L]::uuid[]) $$, :neza)),
  'falta_sucursal', 'a un dueño no se le eligen sucursales');
select pruebas.salir();

-- La encargada solo invita a sus sucursales, también en la lista extra.
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.invitar_equipo('y@pgtap.test', 'reclutador', %L, array[%L]::uuid[]) $$, :neza, :metepec)),
  'sin_permiso', 'la encargada no cuela otra sede en las extra');
select pruebas.salir();

-- El invitado ve las dos y entra a las dos.
select pruebas.entrar_como(:'nuevo', 'empresa');
select is((select sucursal_nombre from public.mis_invitaciones_equipo()), 'Metepec, Neza', 've las dos sucursales');
select public.aceptar_invitacion_equipo(:'inv');
select results_eq('select id from public.sucursales order by id',
  format('values (%L::uuid), (%L::uuid)', :neza, :metepec), 'entra a las dos sucursales');
select pruebas.salir();

-- Aceptar a quien pidió entrar, también en dos sucursales.
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado) values (:org, 'HJP010101AA1', 'Jardín', '57000', 'verificado');
select pruebas.crear_usuario('fase0-pide@pgtap.test', 'empresa') as pide \gset
select pruebas.entrar_como(:'pide', 'empresa');
select is((select public.pedir_acceso('HJP010101AA1')), 'Hospital Jardín Pgtap', 'pide acceso');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format($$ select public.resolver_acceso((select id from public.solicitudes_acceso where estado = 'pendiente'), true, 'reclutador', %L, array[%L]::uuid[]) $$, :neza, :metepec)),
  'bien', 'la dueña acepta en dos sucursales');
select pruebas.salir();
select pruebas.entrar_como(:'pide', 'empresa');
select is((select count(*)::int from public.sucursales), 2, 'y entra a las dos');
select pruebas.salir();

select * from finish();
rollback;
