begin;
\ir _apoyo.psql
select plan(8);

select pruebas.crear_usuario('ana@prueba.test', 'candidato') as ana \gset
select pruebas.crear_usuario('admin@prueba.test', 'admin') as admin \gset

-- El servidor registra una acción (la función existe solo para service_role y funciones internas).
select privado.registrar_auditoria('prueba.accion', 'perfil', :'ana', '{"motivo":"prueba"}');
select is((select count(*)::int from public.auditoria where accion = 'prueba.accion'), 1, 'se registra la acción');

-- Nadie la puede cambiar ni borrar, ni siquiera el dueño de la base.
select throws_ok($$ update public.auditoria set accion = 'otra.accion' $$, '42501', null, 'no se edita');
select throws_ok($$ delete from public.auditoria $$, '42501', null, 'no se borra');
select throws_ok($$ truncate public.auditoria $$, '42501', null, 'no se vacía');

-- La candidata no la lee ni escribe en ella.
select pruebas.entrar_como(:'ana', 'candidato');
select is_empty('select 1 from public.auditoria', 'la candidata no lee la bitácora');
select throws_ok(
  $$ select privado.registrar_auditoria('falsa.accion') $$,
  '42501', null, 'la candidata no puede escribir en la bitácora'
);
select throws_ok(
  $$ insert into public.auditoria (accion) values ('falsa.accion') $$,
  '42501', null, 'la candidata no inserta directo'
);
select pruebas.salir();

-- Admin con segundo factor sí la lee.
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select isnt_empty('select 1 from public.auditoria', 'admin con segundo factor lee la bitácora');
select pruebas.salir();

select * from finish();
rollback;
