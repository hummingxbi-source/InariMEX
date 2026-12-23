begin;
\ir _apoyo.psql
select plan(7);

select pruebas.crear_usuario('beto@pgtap.test', 'empresa') as beto \gset
select pruebas.crear_usuario('admin@pgtap.test', 'admin') as admin \gset

-- Admin con segundo factor crea y edita; cada cambio queda en la bitácora con su autor.
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select lives_ok(
  $$ insert into public.config (clave, valor) values ('cv.precio_centavos', '4900') $$,
  'admin crea un ajuste'
);
select lives_ok(
  $$ update public.config set valor = '5900' where clave = 'cv.precio_centavos' $$,
  'admin edita un ajuste'
);
select pruebas.salir();

select results_eq(
  $$ select accion from public.auditoria where recurso_tipo = 'config' and recurso_id = 'cv.precio_centavos' order by id $$,
  $$ values ('config.crear'), ('config.editar') $$,
  'los cambios quedan en la bitácora'
);
select is(
  (select actualizado_por from public.config where clave = 'cv.precio_centavos'),
  :'admin'::uuid,
  'se guarda quién hizo el cambio'
);

-- La empresa no la lee ni la cambia.
select pruebas.entrar_como(:'beto', 'empresa');
select is_empty('select 1 from public.config', 'la empresa no lee la configuración');
select throws_ok(
  $$ insert into public.config (clave, valor) values ('planes.pro', '0') $$,
  '42501', null, 'la empresa no crea ajustes'
);
select pruebas.salir();

-- Admin sin segundo factor tampoco.
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is_empty('select 1 from public.config', 'admin sin segundo factor no lee la configuración');
select pruebas.salir();

select * from finish();
rollback;
