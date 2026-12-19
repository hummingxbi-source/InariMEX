-- Parte A · vacantes_guardadas (RF-37, D-030): cada candidato guarda, ve y quita solo las suyas,
-- y solo puede guardar vacantes que puede ver.
begin;
\ir _apoyo.psql
select plan(10);

select pruebas.crear_usuario('vg-cand1@pgtap.test', 'candidato') as cand1 \gset
select pruebas.crear_usuario('vg-cand2@pgtap.test', 'candidato') as cand2 \gset
select pruebas.crear_usuario('vg-emp@pgtap.test', 'empresa') as emp \gset

insert into public.candidatos (perfil_id) values (:'cand1'), (:'cand2');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion) values
  ('cccccccc-3000-4000-8000-000000000001', 'Empresa VG', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id) values
  ('cccccccc-3000-4000-8000-000000000001', :'emp');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio,
  estado, publicada_en
) values
  ('dddddddd-3000-4000-8000-000000000001', 'cccccccc-3000-4000-8000-000000000001', 'Publicada VG',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day'),
  ('dddddddd-3000-4000-8000-000000000002', 'cccccccc-3000-4000-8000-000000000001', 'Borrador VG',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'borrador', null);

select pruebas.entrar_como(:'cand1', 'candidato');
select lives_ok(
  format($$ insert into public.vacantes_guardadas (candidato_id, vacante_id)
            values (%L, 'dddddddd-3000-4000-8000-000000000001') $$, :'cand1'),
  'el candidato guarda una vacante publicada');
select throws_ok(
  format($$ insert into public.vacantes_guardadas (candidato_id, vacante_id)
            values (%L, 'dddddddd-3000-4000-8000-000000000002') $$, :'cand1'),
  '42501', null, 'no puede guardar una vacante que no ve (borrador)');
select throws_ok(
  format($$ insert into public.vacantes_guardadas (candidato_id, vacante_id)
            values (%L, 'dddddddd-3000-4000-8000-000000000001') $$, :'cand2'),
  '42501', null, 'no puede guardar a nombre de otro');
select throws_ok(
  format($$ insert into public.vacantes_guardadas (candidato_id, vacante_id)
            values (%L, 'dddddddd-3000-4000-8000-000000000001') $$, :'cand1'),
  '23505', null, 'guardar dos veces la misma no se duplica');
select is((select count(*)::int from public.vacantes_guardadas), 1, 've la suya');
reset role;

select pruebas.entrar_como(:'cand2', 'candidato');
select is((select count(*)::int from public.vacantes_guardadas), 0, 'otro candidato no ve las ajenas');
delete from public.vacantes_guardadas;
reset role;
select is((select count(*)::int from public.vacantes_guardadas), 1, 'ni las puede borrar');

select pruebas.entrar_como(:'emp', 'empresa');
select is((select count(*)::int from public.vacantes_guardadas), 0,
  'la empresa no sabe quién guardó su vacante');
reset role;

select pruebas.entrar_como(:'cand1', 'candidato');
delete from public.vacantes_guardadas where vacante_id = 'dddddddd-3000-4000-8000-000000000001';
select is((select count(*)::int from public.vacantes_guardadas), 0, 'el dueño la quita');
select throws_ok(
  $$ update public.vacantes_guardadas set creado_en = now() $$,
  '42501', null, 'no hay update');
reset role;

select * from finish();
rollback;
