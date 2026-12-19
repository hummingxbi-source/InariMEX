-- Parte B · Fase 1: quién ve, sube, cambia y borra la constancia fiscal (D-065).
-- Supabase no deja borrar directo en storage.objects, así que el borrado se prueba con la función
-- que usa la política (privado.constancia_por_borrar).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

\set rfc '''f3000000-0000-4000-8000-000000000001'''
\set ruta '''f0000000-0000-4000-8000-000000000001/f3000000-0000-4000-8000-000000000001'''

select is((select public from storage.buckets where id = 'constancias-fiscales'), false, 'el bucket es privado');

-- Persona física (13 caracteres), todavía sin revisar.
insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal)
values (:rfc, :org, 'PEPJ800101AB1', 'Persona de Prueba', '57000');

select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista($$ insert into storage.objects (bucket_id, name) values ('constancias-fiscales', 'f0000000-0000-4000-8000-000000000001/otra') $$),
  '42501', 'solo con la ruta de un RFC suyo');
select is(pruebas.pista($$ insert into storage.objects (bucket_id, name) values ('constancias-fiscales', 'f0000000-0000-4000-8000-000000000002/f3000000-0000-4000-8000-000000000001') $$),
  '42501', 'no sube en la carpeta de otra empresa');
select is(pruebas.pista(format($$ insert into storage.objects (bucket_id, name) values ('constancias-fiscales', %L) $$, :ruta)),
  'bien', 'la dueña sube la suya');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 1, 'y la lee');
select is(privado.constancia_por_borrar(:ruta), false, 'la empresa no la borra');
select is(pruebas.pista(format($$ select public.constancia_borrada(%L) $$, :rfc)), 'sin_permiso', 'ni dice que se borró');
select pruebas.salir();

-- Nadie más: ni su propio equipo, ni otra empresa, ni un candidato, ni el admin sin segundo factor.
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 0, 'la encargada no la ve');
select is(pruebas.pista(format($$ insert into storage.objects (bucket_id, name) values ('constancias-fiscales', %L) $$, :ruta)), '42501', 'ni la sube');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 0, 'el reclutador tampoco');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 0, 'otra empresa no la ve');
select is(pruebas.pista(format($$ insert into storage.objects (bucket_id, name) values ('constancias-fiscales', %L) $$, :ruta)), '42501', 'ni la reemplaza');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 0, 'un candidato no la ve');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 0, 'el admin sin segundo factor tampoco');
select pruebas.salir();

-- Mientras Luis revisa, el archivo no cambia.
alter table public.organizaciones disable trigger organizaciones_estados;
update public.organizaciones set estado_verificacion = 'en_revision' where id = :org;
select pruebas.entrar_como(:'duena', 'empresa');
update storage.objects set metadata = '{"cambio": true}' where name = :ruta;
select is((select metadata from storage.objects where name = :ruta), null, 'en revisión no se reemplaza');
select is((select count(*)::int from storage.objects where name = :ruta), 1, 'pero sí se lee');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 1, 'el admin la abre para revisarla');
select is(privado.constancia_por_borrar(:ruta), false, 'pendiente: todavía no se borra');
select pruebas.salir();
update public.organizaciones set estado_verificacion = 'verificada' where id = :org;
update public.organizacion_rfc set estado = 'verificado', constancia_path = :ruta where id = :rfc;

select pruebas.entrar_como(:'duena', 'empresa');
update storage.objects set metadata = '{"cambio": true}' where name = :ruta;
select is((select metadata from storage.objects where name = :ruta), null, 'ya verificada tampoco se reemplaza');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(privado.constancia_por_borrar(:ruta), true, 'persona física revisada: se borra');
select is(pruebas.pista(format($$ select public.constancia_borrada(%L) $$, :rfc)), 'bien', 'y se quita la ruta');
select pruebas.salir();
select is((select constancia_path from public.organizacion_rfc where id = :rfc), null, 'ya no apunta a ningún archivo');

-- La de una persona moral (12 caracteres) se conserva.
insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal, estado, constancia_path)
values ('f3000000-0000-4000-8000-000000000002', :org, 'HJP010101AA1', 'Jardín', '57000', 'verificado',
  'f0000000-0000-4000-8000-000000000001/f3000000-0000-4000-8000-000000000002');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(privado.constancia_por_borrar('f0000000-0000-4000-8000-000000000001/f3000000-0000-4000-8000-000000000002'), false,
  'la de una persona moral no se borra');
select is(pruebas.pista($$ select public.constancia_borrada('f3000000-0000-4000-8000-000000000002') $$), 'transicion_invalida', 'ni se quita su ruta');
select pruebas.salir();

select * from finish();
rollback;
