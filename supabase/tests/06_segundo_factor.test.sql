begin;
\ir _apoyo.psql
select plan(11);

select pruebas.crear_usuario('ana@pgtap.test', 'candidato') as ana \gset
select pruebas.crear_usuario('admin@pgtap.test', 'admin') as admin \gset
select pruebas.crear_usuario('otro-admin@pgtap.test', 'admin') as otro \gset

select ok(
  not has_function_privilege('anon', 'public.apartar_intento_segundo_factor()', 'execute')
  and not has_function_privilege('anon', 'public.anotar_segundo_factor(boolean)', 'execute'),
  'el visitante no puede llamar a estas funciones'
);

select pruebas.entrar_como(:'ana', 'candidato', 'aal2');
select throws_ok(
  'select public.apartar_intento_segundo_factor()', '42501', null, 'una candidata no aparta intentos'
);
select throws_ok(
  'select public.anotar_segundo_factor(true)', '42501', null, 'una candidata no anota en la bitácora'
);
select pruebas.salir();

-- Con la pura contraseña puede intentar, pero no decir que ya entró.
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select throws_ok(
  'select public.anotar_segundo_factor(false)', '42501', null, 'sin segundo factor no se anota la entrada'
);
select is(
  (select array_agg(public.apartar_intento_segundo_factor()) from generate_series(1, 5)),
  array[true, true, true, true, true], 'los primeros 5 intentos pasan'
);
select is(public.apartar_intento_segundo_factor(), false, 'el sexto se rechaza');
select pruebas.salir();

select is(
  (select count(*)::int from public.auditoria where accion = 'segundo_factor.intento' and actor_id = :'admin'),
  5, 'los rechazados no se anotan: el bloqueo no se alarga solo'
);

select pruebas.entrar_como(:'otro', 'admin', 'aal1');
select is(public.apartar_intento_segundo_factor(), true, 'el bloqueo es por cuenta');
select pruebas.salir();

-- Al entrar bien, la cuenta de intentos empieza de cero.
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select lives_ok('select public.anotar_segundo_factor(false)', 'con segundo factor se anota la entrada');
select is(public.apartar_intento_segundo_factor(), true, 'después de entrar vuelve a tener intentos');
select pruebas.salir();

select is(
  (select count(*)::int from public.auditoria where accion = 'segundo_factor.entrar' and actor_id = :'admin'),
  1, 'la entrada queda en la bitácora a nombre del administrador'
);

select * from finish();
rollback;
