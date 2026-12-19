-- Parte B · Fase 1: documentos que se suben antes de guardar el RFC (D-069).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

select pruebas.entrar_como(:'nuevo', 'empresa');
select is(pruebas.pista($$ insert into public.organizaciones (id, nombre_comercial, sector, municipio)
  values ('f0000000-0000-4000-8000-000000000006', 'Fonda Pgtap', 'restaurantes', 'Toluca') $$), 'bien', 'una empresa se crea sin tipo');
select is(pruebas.pista($$ insert into storage.objects (bucket_id, name) values ('constancias-fiscales', 'f0000000-0000-4000-8000-000000000006/f3000000-0000-4000-8000-000000000006') $$),
  'bien', 'sube la constancia antes de guardar su RFC');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 1, 'y la ve');
select is(privado.constancia_editable('f0000000-0000-4000-8000-000000000006/f3000000-0000-4000-8000-000000000006'), true, 'la puede quitar');
select is(privado.constancia_editable('f0000000-0000-4000-8000-000000000001/f3000000-0000-4000-8000-000000000006'), false, 'no en la carpeta de otra empresa');
select is(privado.constancia_editable('f0000000-0000-4000-8000-000000000006/cualquier-nombre'), false, 'ni con otro nombre');
select pruebas.salir();

-- El id de un RFC ajeno o ya revisado no sirve para colarse.
insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal, estado) values
  ('f3000000-0000-4000-8000-000000000001', :org, 'HJP010101AA1', 'Jardín', '57000', 'verificado'),
  ('f3000000-0000-4000-8000-000000000009', 'f0000000-0000-4000-8000-000000000006', 'ABC010101AA1', 'Fonda', '50000', 'rechazado');
select pruebas.entrar_como(:'nuevo', 'empresa');
select is(privado.constancia_editable('f0000000-0000-4000-8000-000000000006/f3000000-0000-4000-8000-000000000001'), false, 'no usa el id de un RFC de otra empresa');
select is(privado.constancia_editable('f0000000-0000-4000-8000-000000000006/f3000000-0000-4000-8000-000000000009'), false, 'ni cambia la de un RFC rechazado');
select is(pruebas.pista($$ select public.descartar_y_pedir_acceso('ZZZ010101AA1') $$), 'empresa_no_encontrada', 'primero revisa que la empresa exista');
select is(pruebas.pista($$ select public.descartar_y_pedir_acceso('HJP010101AA1') $$), 'registro_en_uso', 'y luego que no haya documentos');
select pruebas.salir();

select pruebas.entrar_como(:'ajena', 'empresa');
select is((select count(*)::int from storage.objects where bucket_id = 'constancias-fiscales'), 0, 'otra empresa no la ve');
select pruebas.salir();

select * from finish();
rollback;
