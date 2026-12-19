-- Parte A · public.mis_postulaciones() (RF-36, D-027): el candidato ve sus postulaciones con el
-- puesto y la empresa aunque la vacante ya no esté publicada, y nadie más las ve por aquí.
begin;
\ir _apoyo.psql
select plan(9);

select pruebas.crear_usuario('mp-cand1@pgtap.test', 'candidato') as cand1 \gset
select pruebas.crear_usuario('mp-cand2@pgtap.test', 'candidato') as cand2 \gset
select pruebas.crear_usuario('mp-emp1@pgtap.test', 'empresa') as emp1 \gset
select pruebas.crear_usuario('mp-admin@pgtap.test', 'admin') as admin \gset

insert into public.candidatos (perfil_id, municipio, sector, sueldo_min, turnos) values
  (:'cand1', 'Toluca', 'salud', 9000, '{matutino}'),
  (:'cand2', 'Toluca', 'salud', 9000, '{matutino}');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion) values
  ('cccccccc-1000-4000-8000-000000000001', 'Clínica Mis Ficticia', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id) values
  ('cccccccc-1000-4000-8000-000000000001', :'emp1');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio,
  estado, publicada_en
) values
  ('dddddddd-1000-4000-8000-000000000001', 'cccccccc-1000-4000-8000-000000000001', 'Puesto que se cierra',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day'),
  ('dddddddd-1000-4000-8000-000000000002', 'cccccccc-1000-4000-8000-000000000001', 'Puesto abierto',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day');

select pruebas.entrar_como(:'cand1', 'candidato');
select public.postularme('dddddddd-1000-4000-8000-000000000001') as p1 \gset
select public.postularme('dddddddd-1000-4000-8000-000000000002') as p2 \gset
reset role;

select is(
  (select count(*)::int from public.vacantes where id = 'dddddddd-1000-4000-8000-000000000001' and vence_en > now()),
  1,
  'la vacante publicada tiene plazo vigente'
);

-- La empresa cierra una (como postgres, igual que lo haría su pantalla).
update public.vacantes set estado = 'cerrada' where id = 'dddddddd-1000-4000-8000-000000000001';

select pruebas.entrar_como(:'cand1', 'candidato');
select is(
  (select count(*)::int from public.vacantes where id = 'dddddddd-1000-4000-8000-000000000001'),
  0,
  'el candidato ya no lee la vacante cerrada directo (política de B intacta)'
);
select results_eq(
  $$ select titulo, empresa_nombre, vacante_abierta, estado from public.mis_postulaciones()
      where vacante_id in ('dddddddd-1000-4000-8000-000000000001', 'dddddddd-1000-4000-8000-000000000002')
      order by titulo $$,
  $$ values ('Puesto abierto', 'Clínica Mis Ficticia', true, 'enviada'),
            ('Puesto que se cierra', 'Clínica Mis Ficticia', false, 'enviada') $$,
  'mis_postulaciones da puesto y empresa, y marca cuál sigue abierta'
);
select is(
  (select count(*)::int from public.postulacion_eventos where postulacion_id in (:'p1', :'p2')),
  2,
  'el candidato lee el historial de sus dos postulaciones'
);
reset role;

select pruebas.entrar_como(:'cand2', 'candidato');
select is(
  (select count(*)::int from public.mis_postulaciones() where id in (:'p1', :'p2')),
  0,
  'otro candidato no ve las postulaciones ajenas'
);
reset role;

select pruebas.entrar_como(:'emp1', 'empresa');
select is(
  (select count(*)::int from public.mis_postulaciones()),
  0,
  'una empresa no obtiene nada (es solo para candidatos)'
);
reset role;

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(
  (select count(*)::int from public.mis_postulaciones()),
  0,
  'el admin tampoco: lo suyo va por sus propias pantallas'
);
reset role;

set local role anon;
select throws_ok(
  $$ select * from public.mis_postulaciones() $$,
  '42501', null, 'sin sesión no se puede llamar'
);
reset role;

select is(
  (select prosecdef from pg_proc where oid = 'public.mis_postulaciones()'::regprocedure),
  true,
  'es security definer (con search_path fijo en la migración)'
);

select * from finish();
rollback;
