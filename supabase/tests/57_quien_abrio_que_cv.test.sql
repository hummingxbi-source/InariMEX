-- Parte B · Fase 4 (EMPRESA-CIERRE 4.4, regla 11): el registro de quién abrió qué CV. Lo que se
-- cuida: solo el dueño lo ve; ni el encargado, ni el reclutador, ni otra empresa, ni un candidato.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(5);

-- La encargada de Neza abrió el CV de Ana (se anota en vistas_perfil; aquí se simula el renglón).
insert into public.vistas_perfil (organizacion_id, sucursal_id, usuario_id, candidato_id, origen, postulacion_id)
values (:org, :neza, :'encargada', :'ana', 'postulacion', :'p_ana');

-- La dueña ve el registro, con el candidato correcto.
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  (select count(*)::int from public.cv_abiertos()),
  1,
  'la dueña ve el registro de CV abiertos'
);
select is(
  (select candidato_id from public.cv_abiertos() limit 1),
  :'ana'::uuid,
  'el registro apunta al candidato cuyo CV se abrió'
);
select pruebas.salir();

-- La encargada no lo ve (es un control del dueño sobre su equipo).
select pruebas.entrar_como(:'encargada', 'empresa');
select is(
  (select count(*)::int from public.cv_abiertos()),
  0,
  'una encargada no ve el registro de quién abrió qué CV'
);
select pruebas.salir();

-- Otra empresa no ve nada.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  (select count(*)::int from public.cv_abiertos()),
  0,
  'otra empresa no ve el registro'
);
select pruebas.salir();

-- Un candidato tampoco.
select pruebas.entrar_como(:'ana', 'candidato');
select is(
  (select count(*)::int from public.cv_abiertos()),
  0,
  'un candidato no ve el registro'
);
select pruebas.salir();

select * from finish();
rollback;
