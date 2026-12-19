-- Parte C · puede_ver_perfil (D-028): la empresa lee el CV de quien se postuló a sus vacantes,
-- solo lee, y lo deja de ver si el candidato se retira. Nadie más gana acceso.
begin;
\ir _apoyo.psql
select plan(16);

select pruebas.crear_usuario('pv-cand1@pgtap.test', 'candidato') as cand1 \gset
select pruebas.crear_usuario('pv-cand2@pgtap.test', 'candidato') as cand2 \gset
select pruebas.crear_usuario('pv-emp1@pgtap.test', 'empresa') as emp1 \gset
select pruebas.crear_usuario('pv-emp2@pgtap.test', 'empresa') as emp2 \gset

update public.perfiles set nombre = 'Candidata Uno' where id = :'cand1';
insert into public.candidatos (perfil_id, municipio, sector, sueldo_min, turnos) values
  (:'cand1', 'Toluca', 'salud', 9000, '{matutino}'),
  (:'cand2', 'Toluca', 'salud', 9000, '{matutino}');
insert into public.candidato_contacto (candidato_id, celular) values (:'cand1', '5512345678'), (:'cand2', '5587654321');
insert into public.experiencias (candidato_id, puesto, empresa, inicio)
values (:'cand1', 'Enfermera', 'Hospital Ficticio', date '2022-01-01');
insert into public.formaciones (candidato_id, grado, escuela)
values (:'cand1', 'tecnico', 'Escuela Ficticia');
insert into storage.objects (bucket_id, name) values ('fotos-candidatos', :'cand1' || '/foto.webp');

insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion) values
  ('cccccccc-2000-4000-8000-000000000001', 'Clínica PV Uno', 'pyme', 'salud', 'Toluca', 'verificada'),
  ('cccccccc-2000-4000-8000-000000000002', 'Clínica PV Dos', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id) values
  ('cccccccc-2000-4000-8000-000000000001', :'emp1'),
  ('cccccccc-2000-4000-8000-000000000002', :'emp2');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio,
  estado, publicada_en
) values
  ('dddddddd-2000-4000-8000-000000000001', 'cccccccc-2000-4000-8000-000000000001', 'Vacante PV',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day');

-- Antes de postularse, la empresa no ve nada.
select pruebas.entrar_como(:'emp1', 'empresa');
select is((select count(*)::int from public.candidatos where perfil_id = :'cand1'), 0,
  'antes de postularse, la empresa no ve el CV');
reset role;

select pruebas.entrar_como(:'cand1', 'candidato');
select public.postularme('dddddddd-2000-4000-8000-000000000001') as p1 \gset
reset role;

-- La empresa de la vacante ve el CV completo, la foto y el nombre.
select pruebas.entrar_como(:'emp1', 'empresa');
select is((select municipio from public.abrir_cv(:'p1')), 'Toluca',
  'la empresa abre el CV de quien se postuló (D-062: con abrir_cv, sin celular)');
select is((select count(*)::int from public.experiencias where candidato_id = :'cand1'), 1,
  'y su experiencia');
select is((select count(*)::int from public.formaciones where candidato_id = :'cand1'), 1,
  'y su formación');
select is((select nombre from public.perfiles where id = :'cand1'), 'Candidata Uno',
  'y su nombre');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'fotos-candidatos' and name = :'cand1' || '/foto.webp'),
  1, 'y su foto');
select is((select count(*)::int from public.candidatos where perfil_id = :'cand2'), 0,
  'pero no el de alguien que no se postuló');

-- Solo lee.
update public.candidatos set municipio = 'Otro' where perfil_id = :'cand1';
reset role;
select is((select municipio from public.candidatos where perfil_id = :'cand1'), 'Toluca',
  'la empresa no puede cambiar el CV');

-- Otra empresa no ve nada.
select pruebas.entrar_como(:'emp2', 'empresa');
select is((select count(*)::int from public.candidatos where perfil_id = :'cand1'), 0,
  'otra empresa no ve el CV');
select is((select count(*)::int from public.perfiles where id = :'cand1'), 0,
  'ni su nombre');
select is(
  (select count(*)::int from storage.objects where name = :'cand1' || '/foto.webp'), 0,
  'ni su foto');
reset role;

-- Otro candidato tampoco gana acceso.
select pruebas.entrar_como(:'cand2', 'candidato');
select is((select count(*)::int from public.candidatos where perfil_id = :'cand1'), 0,
  'otro candidato no ve el CV');
reset role;

-- La función de fondo no se puede llamar directo.
select pruebas.entrar_como(:'emp2', 'empresa');
select throws_ok(
  format($$ select privado.puede_ver_perfil('cccccccc-2000-4000-8000-000000000001', %L) $$, :'cand1'),
  '42501', null, 'nadie llama puede_ver_perfil con otra empresa');
reset role;

-- Descartado: la empresa lo sigue viendo (su historial).
select pruebas.entrar_como(:'emp1', 'empresa');
select public.cambiar_estado_postulacion(:'p1', 'descartado', null);
select is((select count(*)::int from public.abrir_cv(:'p1')), 1,
  'descartado: la empresa sigue viendo el CV');
reset role;

-- Retirada: deja de verlo (se arma una segunda postulación para retirarla).
select pruebas.salir();
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio,
  estado, publicada_en
) values
  ('dddddddd-2000-4000-8000-000000000002', 'cccccccc-2000-4000-8000-000000000002', 'Vacante PV dos',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day');
select pruebas.entrar_como(:'cand1', 'candidato');
select public.postularme('dddddddd-2000-4000-8000-000000000002') as p2 \gset
reset role;
select pruebas.entrar_como(:'emp2', 'empresa');
select is((select count(*)::int from public.abrir_cv(:'p2')), 1,
  'la segunda empresa lo ve al postularse');
reset role;
select pruebas.entrar_como(:'cand1', 'candidato');
select public.cambiar_estado_postulacion(:'p2', 'retirada', null);
reset role;
select pruebas.entrar_como(:'emp2', 'empresa');
select is(
  (select count(*)::int from public.abrir_cv(:'p2'))
  + (select count(*)::int from public.experiencias where candidato_id = :'cand1'), 0,
  'si el candidato se retira, la empresa deja de ver su CV');
reset role;

select * from finish();
rollback;
