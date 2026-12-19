-- Parte C · postulaciones y postulacion_eventos: RLS (matriz 6.1), estados (6.3) y reglas de
-- postulación (RN-17, RF-33). `supabase test db` corre con la semilla cargada: los conteos se
-- limitan a los ids de esta prueba.
begin;
\ir _apoyo.psql
select plan(58);

select pruebas.crear_usuario('cand1@pgtap.test', 'candidato') as cand1 \gset
select pruebas.crear_usuario('cand2@pgtap.test', 'candidato') as cand2 \gset
select pruebas.crear_usuario('cand3@pgtap.test', 'candidato') as cand3 \gset
select pruebas.crear_usuario('sincv@pgtap.test', 'candidato') as sincv \gset
select pruebas.crear_usuario('emp1@pgtap.test', 'empresa') as emp1 \gset
select pruebas.crear_usuario('emp2@pgtap.test', 'empresa') as emp2 \gset
select pruebas.crear_usuario('admin@pgtap.test', 'admin') as admin \gset

-- Renglones de partida (como postgres, sin RLS).
insert into public.candidatos (perfil_id, municipio, sector, sueldo_min, turnos) values
  (:'cand1', 'Toluca', 'salud', 9000, '{matutino}'),
  (:'cand2', 'Metepec', 'salud', 18000, '{nocturno}'),
  (:'cand3', 'Toluca', 'escuelas', 9000, '{matutino}');

insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion) values
  ('cccccccc-0000-4000-8000-000000000001', 'Clínica Uno Ficticia', 'pyme', 'salud', 'Toluca', 'verificada'),
  ('cccccccc-0000-4000-8000-000000000002', 'Clínica Dos Ficticia', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id) values
  ('cccccccc-0000-4000-8000-000000000001', :'emp1'),
  ('cccccccc-0000-4000-8000-000000000002', :'emp2');

-- d…01 publicada · 02 pausada · 03 cerrada · 04 vencida · 05 borrador (empresa 1); 06 publicada (empresa 2)
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio,
  estado, publicada_en, vence_en
) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', 'Publicada uno',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day', null),
  ('dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 'Pausada uno',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'pausada', now() - interval '1 day', null),
  ('dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000001', 'Cerrada uno',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'cerrada', now() - interval '1 day', null),
  ('dddddddd-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000001', 'Vencida uno',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '40 days', now() - interval '10 days'),
  ('dddddddd-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000002', 'Publicada dos',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day', null);
insert into public.vacantes (id, organizacion_id, titulo, sector) values
  ('dddddddd-0000-4000-8000-000000000005', 'cccccccc-0000-4000-8000-000000000001', 'Borrador uno', 'salud');

---------------------------------------------------------------------------------------------------
-- Coincidencia provisional (RF-34)
---------------------------------------------------------------------------------------------------
select is(
  privado.calcular_coincidencia(:'cand1', 'dddddddd-0000-4000-8000-000000000001'),
  100::smallint,
  'coincidencia: mismo sector, municipio, turno y sueldo dentro del rango = 100'
);
select is(
  privado.calcular_coincidencia(:'cand2', 'dddddddd-0000-4000-8000-000000000001'),
  48::smallint,
  'coincidencia: otro municipio (50 %), otro turno y sueldo esperado 50 % arriba = 48'
);
select is(
  privado.calcular_coincidencia(:'cand3', 'dddddddd-0000-4000-8000-000000000001'),
  0::smallint,
  'coincidencia: sector distinto = 0'
);

---------------------------------------------------------------------------------------------------
-- El candidato se postula (RF-33, RN-17)
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'cand1', 'candidato');

select public.postularme('dddddddd-0000-4000-8000-000000000001') as p1 \gset
select results_eq(
  format('select candidato_id, organizacion_id, estado, coincidencia from public.postulaciones where id = %L', :'p1'),
  format($$ values (%L::uuid, 'cccccccc-0000-4000-8000-000000000001'::uuid, 'enviada', 100::smallint) $$, :'cand1'),
  'se postula a su nombre, en estado enviada y con la coincidencia que calcula la base'
);
select results_eq(
  format('select de_estado, a_estado, actor_id, actor_rol::text from public.postulacion_eventos where postulacion_id = %L', :'p1'),
  format($$ values (null::text, 'enviada', %L::uuid, 'candidato') $$, :'cand1'),
  'queda el primer evento de la línea de tiempo'
);
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000001') $$,
  '23505', 'Ya te postulaste a esta vacante', 'no se postula dos veces a la misma vacante'
);
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000002') $$,
  '23514', 'La vacante ya no recibe postulaciones', 'no se postula a una vacante pausada'
);
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000003') $$,
  '23514', 'La vacante ya no recibe postulaciones', 'no se postula a una vacante cerrada'
);
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000004') $$,
  '23514', 'La vacante ya no recibe postulaciones', 'no se postula a una vacante vencida'
);
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000005') $$,
  '23514', 'La vacante ya no recibe postulaciones', 'no se postula a un borrador'
);
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-0000000000ff') $$,
  '23514', 'La vacante ya no recibe postulaciones', 'no se postula a una vacante que no existe'
);
select throws_ok(
  format($$ insert into public.postulaciones (candidato_id, vacante_id, organizacion_id, coincidencia)
            values (%L, 'dddddddd-0000-4000-8000-000000000006', 'cccccccc-0000-4000-8000-000000000002', 100) $$,
         :'cand1'),
  '42501', null, 'no inserta postulaciones directo (se salta las reglas)'
);
select throws_ok(
  format($$ update public.postulaciones set estado = 'contratado' where id = %L $$, :'p1'),
  '42501', null, 'no actualiza el estado directo'
);
select throws_ok(
  format($$ insert into public.postulacion_eventos (postulacion_id, a_estado) values (%L, 'contratado') $$, :'p1'),
  '42501', null, 'no escribe eventos directo'
);
select public.postularme('dddddddd-0000-4000-8000-000000000006') as p2 \gset
select pruebas.salir();

-- Otro candidato
select pruebas.entrar_como(:'cand2', 'candidato');
select public.postularme('dddddddd-0000-4000-8000-000000000001') as p3 \gset
select results_eq(
  format('select id from public.postulaciones where id in (%L, %L, %L)', :'p1', :'p2', :'p3'),
  format('values (%L::uuid)', :'p3'),
  'un candidato no ve las postulaciones de otro'
);
select is(
  (select count(*)::int from public.postulacion_eventos where postulacion_id = :'p1'),
  0,
  'un candidato no ve el historial de otro'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p1'),
  '42501', null, 'un candidato no retira la postulación de otro'
);
select pruebas.salir();

-- Quien no puede postularse
select pruebas.entrar_como(:'sincv', 'candidato');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000001') $$,
  '23514', 'Completa tu CV antes de postularte', 'sin CV no se postula'
);
select pruebas.salir();

select pruebas.entrar_como(:'emp1', 'empresa');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000006') $$,
  '42501', null, 'una empresa no se postula'
);

---------------------------------------------------------------------------------------------------
-- La empresa ve y mueve las de sus vacantes (matriz 6.1, estados 6.3)
---------------------------------------------------------------------------------------------------
select results_eq(
  format('select id from public.postulaciones where id in (%L, %L, %L) order by id', :'p1', :'p2', :'p3'),
  format('select id from (values (%L::uuid), (%L::uuid)) as t (id) order by id',
         :'p1', :'p3'),
  'la empresa ve las postulaciones a sus vacantes y no las de otra empresa'
);
select is(
  (select count(*)::int from public.postulacion_eventos where postulacion_id = :'p2'),
  0,
  'la empresa no ve el historial de postulaciones de otra empresa'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p2'),
  '42501', null, 'la empresa no cambia postulaciones de otra empresa'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p1'),
  '42501', null, 'la empresa no puede retirar: eso solo lo hace el candidato'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'entrevista') $$, :'p1'),
  '23514', 'No se puede pasar la postulación de enviada a entrevista',
  'transición inválida: no se salta pasos'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'aprobada') $$, :'p1'),
  '23514', null, 'transición inválida: estado que no existe'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'vista', %L) $$, :'p1', repeat('x', 501)),
  '22001', null, 'la nota no pasa de 500 caracteres'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p1'),
  'enviada → vista'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'en_revision', 'Buen perfil para el turno') $$, :'p1'),
  'vista → en_revision con nota'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'entrevista') $$, :'p1'),
  'en_revision → entrevista'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'contratado') $$, :'p1'),
  'entrevista → contratado'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'descartado') $$, :'p1'),
  '23514', null, 'transición inválida: contratado es final'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p3'),
  'enviada → vista (otra postulación)'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'enviada') $$, :'p3'),
  '23514', null, 'transición inválida: no regresa a un estado anterior'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p3'),
  '23514', null, 'transición inválida: al mismo estado'
);
select results_eq(
  format($$ select de_estado, a_estado, nota, actor_rol::text from public.postulacion_eventos
            where postulacion_id = %L order by id $$, :'p1'),
  $$ values (null::text, 'enviada', null::text, 'candidato'),
            ('enviada', 'vista', null, 'empresa'),
            ('vista', 'en_revision', 'Buen perfil para el turno', 'empresa'),
            ('en_revision', 'entrevista', null, 'empresa'),
            ('entrevista', 'contratado', null, 'empresa') $$,
  'cada cambio deja su evento, con nota y quién lo hizo'
);
select throws_ok(
  format($$ update public.postulaciones set estado = 'descartado' where id = %L $$, :'p3'),
  '42501', null, 'la empresa no actualiza el estado directo'
);
select pruebas.salir();

select pruebas.entrar_como(:'emp2', 'empresa');
select results_eq(
  format('select id from public.postulaciones where id in (%L, %L, %L)', :'p1', :'p2', :'p3'),
  format('values (%L::uuid)', :'p2'),
  'la otra empresa solo ve la postulación a su vacante'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'descartado') $$, :'p1'),
  '42501', null, 'la otra empresa no cambia postulaciones ajenas'
);
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- El candidato retira (RN-17)
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'cand1', 'candidato');
select is(
  (select count(*)::int from public.postulacion_eventos where postulacion_id = :'p1'),
  5,
  'el candidato ve toda la línea de tiempo de la suya'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p1'),
  '23514', 'No se puede pasar la postulación de contratado a retirada',
  'no retira después de contratado'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'descartado') $$, :'p2'),
  '42501', null, 'el candidato no mueve el embudo de la empresa'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p2'),
  'retira una postulación enviada'
);
select is(
  (select estado from public.postulaciones where id = :'p2'),
  'retirada',
  'queda retirada'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p2'),
  '23514', null, 'retirada es final'
);
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Administrador: solo con segundo factor (ARQUITECTURA 9.1)
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(
  (select count(*)::int from public.postulaciones where id in (:'p1', :'p2', :'p3')),
  0,
  'el admin sin segundo factor no ve postulaciones'
);
select is(
  (select count(*)::int from public.postulacion_eventos where postulacion_id in (:'p1', :'p2', :'p3')),
  0,
  'el admin sin segundo factor no ve el historial'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'descartado') $$, :'p3'),
  '42501', null, 'el admin sin segundo factor no cambia estados'
);
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(
  (select count(*)::int from public.postulaciones where id in (:'p1', :'p2', :'p3')),
  3,
  'el admin con segundo factor ve todas'
);
select lives_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'descartado', 'Vacante cubierta') $$, :'p3'),
  'el admin con segundo factor puede descartar'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p3'),
  '42501', null, 'el admin no retira a nombre del candidato'
);
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Visitante, llave de servicio y dueño de la base
---------------------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select count(*) from public.postulaciones', '42501', null, 'anon no lee postulaciones');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000001') $$,
  '42501', null, 'anon no ejecuta postularme'
);
reset role;

set local role service_role;
select throws_ok(
  format($$ update public.postulaciones set estado = 'contratado' where id = %L $$, :'p3'),
  '42501', null, 'la llave de servicio tampoco actualiza el estado directo'
);
select throws_ok(
  format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p3'),
  '42501', null, 'la llave de servicio no ejecuta cambiar_estado_postulacion'
);
reset role;

select throws_ok(
  format($$ update public.postulaciones set estado = 'enviada' where id = %L $$, :'p3'),
  '42501', 'El estado solo se cambia con cambiar_estado_postulacion',
  'ni el dueño de la base cambia el estado fuera de la función'
);
select throws_ok(
  format($$ update public.postulaciones set coincidencia = 1 where id = %L $$, :'p3'),
  '42501', null, 'la coincidencia guardada no se cambia'
);
select throws_ok(
  format($$ update public.postulacion_eventos set nota = 'otra' where postulacion_id = %L $$, :'p1'),
  '42501', null, 'el historial no se reescribe'
);
select is(
  (select count(*)::int from public.auditoria
    where accion = 'postulacion.cambiar_estado' and recurso_id in (:'p1', :'p2', :'p3')),
  7,
  'cada cambio de estado queda en la bitácora'
);

select * from finish();
rollback;
