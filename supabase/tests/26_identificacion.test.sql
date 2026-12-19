-- Parte B · Fase 1: identificación de quien registra y lo que se exige para enviar (D-067).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

select is((select public from storage.buckets where id = 'identificaciones'), false, 'el bucket es privado');
select is(privado.correo_generico('ana@gmail.com'), true, 'Gmail es genérico');
select is(privado.correo_generico('Ana@Yahoo.com.mx'), true, 'Yahoo México también');
select is(privado.correo_generico('rh@hospitalficticio.test'), false, 'un dominio propio no');
select is(privado.correo_generico('rh@gmail.hospitalficticio.test'), false, 'se compara el dominio completo');

select pruebas.crear_usuario('fase1-generico@gmail.com', 'empresa') as rosa \gset
select pruebas.entrar_como(:'rosa', 'empresa');
select is(public.necesita_identificacion(), true, 'con correo genérico se pide');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, marca, sede)
values ('f0000000-0000-4000-8000-000000000008', 'Fonda Pgtap', 'pyme', 'restaurantes', 'Toluca', 'Fondas Pgtap', 'Centro');
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, constancia_path)
values ('f0000000-0000-4000-8000-000000000008', 'PEPJ800101AB1', 'Fonda Pgtap', '50000', 'f0000000-0000-4000-8000-000000000008/c');
update public.sucursales set domicilio = 'Calle Siete 7', cp = '50000';
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'falta_identificacion', 'sin identificación no se envía');
select is(pruebas.pista($$ insert into storage.objects (bucket_id, name) values ('identificaciones', 'f0000000-0000-4000-8000-000000000008/frente') $$), 'bien', 'sube el frente');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'falta_identificacion', 'un solo lado no basta');
select is(pruebas.pista($$ insert into storage.objects (bucket_id, name) values ('identificaciones', 'f0000000-0000-4000-8000-000000000008/selfie') $$), '42501', 'nada que no sea frente o reverso');
select is(pruebas.pista($$ insert into storage.objects (bucket_id, name) values ('identificaciones', 'f0000000-0000-4000-8000-000000000001/frente') $$), '42501', 'ni en la carpeta de otra empresa');
insert into storage.objects (bucket_id, name) values ('identificaciones', 'f0000000-0000-4000-8000-000000000008/reverso');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'bien', 'con los dos lados se envía');
update storage.objects set metadata = '{"cambio": true}' where bucket_id = 'identificaciones';
select is((select count(*)::int from storage.objects where bucket_id = 'identificaciones' and metadata is not null), 0, 'en revisión ya no se cambia');
select pruebas.salir();
select is((select count(*)::int from public.verificaciones where tipo = 'ine' and organizacion_id = 'f0000000-0000-4000-8000-000000000008'), 1, 'queda anotado que se comprobó con INE');

select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from storage.objects where bucket_id = 'identificaciones'), 0, 'otra empresa no la ve');
select is(public.necesita_identificacion(), false, 'con correo propio no se pide');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from storage.objects where bucket_id = 'identificaciones'), 0, 'un candidato tampoco');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'identificaciones'), 0, 'ni el admin sin segundo factor');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from storage.objects where bucket_id = 'identificaciones'), 2, 'el admin la abre para revisar');
select is(privado.identificacion_por_borrar('f0000000-0000-4000-8000-000000000008/frente'), false, 'no la borra antes de decidir');
select public.resolver_verificacion('organizacion', 'f0000000-0000-4000-8000-000000000008', 'aprobada');
select is(privado.identificacion_por_borrar('f0000000-0000-4000-8000-000000000008/frente'), true, 'al resolver sí');
select pruebas.salir();

select * from finish();
rollback;
