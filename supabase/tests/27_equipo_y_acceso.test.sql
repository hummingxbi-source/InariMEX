-- Parte B · Fase 1: quién ve al equipo, las solicitudes y cuándo se descarta un registro (D-068).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado)
values (:org, 'HJP010101AA1', 'Jardín', '57000', 'verificado');

-- Equipo
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.mi_equipo()), 3, 'la dueña ve a los tres');
select is((select correo from public.mi_equipo() where soy_yo), 'fase0-duena@pgtap.test', 'y se reconoce');
select is((select sucursales from public.mi_equipo() where rol = 'encargado'), array[:neza]::uuid[], 'con sus sucursales');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select array_agg(correo) from public.mi_equipo()), array['fase0-encargada@pgtap.test'], 'la encargada de Neza no ve al de Metepec ni a la dueña');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.mi_equipo()), 0, 'el reclutador no ve al equipo');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is((select count(*)::int from public.mi_equipo()), 1, 'otra empresa solo se ve a sí misma');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.mi_equipo()), 0, 'un candidato no ve equipos');
select pruebas.salir();

-- Registro a medias de una empresa que ya existe: lo descarta y pide acceso.
select pruebas.entrar_como(:'nuevo', 'empresa');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values ('f0000000-0000-4000-8000-000000000007', 'Hospital Jardín Neza', 'clinica_hospital', 'salud', 'Nezahualcóyotl');
select is(pruebas.pista($$ select public.pedir_acceso('HJP010101AA1') $$), 'sin_permiso', 'con una empresa propia no pide acceso');
insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal)
values ('f3000000-0000-4000-8000-000000000007', 'f0000000-0000-4000-8000-000000000007', 'ABC010101AA1', 'Otra', '57000');
update public.sucursales set rfc_id = 'f3000000-0000-4000-8000-000000000007';
insert into public.vacantes (organizacion_id, titulo, sector) values ('f0000000-0000-4000-8000-000000000007', 'Borrador', 'salud');
select is(pruebas.pista($$ select public.descartar_registro() $$), 'registro_en_uso', 'con vacantes no se descarta');
delete from public.vacantes;
select is(pruebas.pista($$ select public.descartar_y_pedir_acceso('ZZZ010101AA1') $$), 'empresa_no_encontrada', 'con un RFC que no existe');
select is((select count(*)::int from public.organizaciones), 1, 'no pierde lo que llevaba');
select is((select count(*)::int from public.mi_solicitud_acceso()), 0, 'ni queda una solicitud');
select is((select public.descartar_y_pedir_acceso('hjp010101aa1')), 'Hospital Jardín Pgtap', 'con el correcto, cambia el registro por la solicitud');
select is((select empresa_nombre || ' · ' || estado from public.mi_solicitud_acceso()), 'Hospital Jardín Pgtap · pendiente', 've en qué va');
select is((select count(*)::int from public.solicitudes_de_mi_equipo()), 0, 'sin ver las de nadie más');
select pruebas.salir();
select is((select count(*)::int from public.organizaciones where id = 'f0000000-0000-4000-8000-000000000007'), 0, 'el registro a medias ya no existe');

select pruebas.entrar_como(:'duena', 'empresa');
select is((select correo from public.solicitudes_de_mi_equipo()), 'fase0-nuevo@pgtap.test', 'la dueña ve quién pide entrar');
select is(pruebas.pista($$ select public.descartar_registro() $$), 'registro_en_uso', 'una empresa verificada no se descarta');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.solicitudes_de_mi_equipo()), 0, 'la encargada no ve solicitudes');
select is(pruebas.pista($$ select public.descartar_registro() $$), 'sin_permiso', 'ni descarta la empresa');
select pruebas.salir();

select * from finish();
rollback;
