begin;
\ir _apoyo.psql
select plan(11);

select pruebas.crear_usuario('ana@prueba.test', 'candidato') as ana \gset
select pruebas.crear_usuario('beto@prueba.test', 'empresa') as beto \gset
select pruebas.crear_usuario('admin@prueba.test', 'admin') as admin \gset
select pruebas.crear_usuario('sin.rol@prueba.test', null) as sinrol \gset

-- El perfil se crea con el rol que fijó el servidor.
select is((select rol::text from public.perfiles where id = :'ana'), 'candidato', 'perfil creado con su rol');
select is((select count(*)::int from public.perfiles where id = :'sinrol'), 0, 'sin rol en app_metadata no hay perfil');

-- Candidata: solo ve su propio perfil.
select pruebas.entrar_como(:'ana', 'candidato');
select results_eq(
  'select id from public.perfiles',
  format('values (%L::uuid)', :'ana'),
  'la candidata solo ve su perfil'
);
select is_empty(
  format('select 1 from public.perfiles where id = %L', :'beto'),
  'la candidata no ve el perfil de la empresa'
);

-- Puede cambiar su nombre, pero no su rol ni su estado.
select lives_ok($$ update public.perfiles set nombre = 'Ana' $$, 'cambia su nombre');
select throws_ok(
  $$ update public.perfiles set rol = 'admin' $$,
  '42501', null, 'no puede subirse a admin'
);
select throws_ok(
  $$ update public.perfiles set estado = 'activo' $$,
  '42501', null, 'no puede cambiar su estado'
);

-- Intentar editar el perfil de otro no afecta ningún renglón.
update public.perfiles set nombre = 'Hackeado' where id = :'beto';
select pruebas.salir();
select isnt((select nombre from public.perfiles where id = :'beto'), 'Hackeado', 'no edita el perfil de otro');

-- Tampoco puede crear perfiles.
select pruebas.entrar_como(:'ana', 'candidato');
select throws_ok(
  format($$ insert into public.perfiles (id, rol) values (%L, 'admin') $$, :'sinrol'),
  '42501', null, 'no puede crear perfiles'
);
select pruebas.salir();

-- Admin sin segundo factor no ve perfiles ajenos; con segundo factor sí.
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from public.perfiles), 1, 'admin sin segundo factor solo ve el suyo');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(
  (select count(*)::int from public.perfiles where id in (:'ana', :'beto', :'admin')),
  3,
  'admin con segundo factor ve todos'
);
select pruebas.salir();

select * from finish();
rollback;
