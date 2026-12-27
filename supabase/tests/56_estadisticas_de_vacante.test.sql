-- Parte B · Fase 4 (EMPRESA-CIERRE 4.5): estadísticas por vacante y comparativo de sucursales.
-- Lo que se cuida: solo las ve quien atiende la vacante (y el comparativo, solo el dueño). Una
-- vacante ajena o de una sucursal que no atiendes sale vacía. Son funciones de solo lectura.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(9);

-- La dueña ve las de una vacante de su organización, con la postulación de Ana.
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  (select count(*)::int from public.estadisticas_de_vacante(:v_neza)),
  1,
  'la dueña ve las estadísticas de una vacante de su organización'
);
select is(
  (select postulaciones from public.estadisticas_de_vacante(:v_neza)),
  1,
  'cuenta la postulación de Ana a la vacante de Neza'
);
select is(
  (select etapa_enviada from public.estadisticas_de_vacante(:v_neza)),
  1,
  'la postulación recién llegada está en "enviada"'
);
-- El comparativo del dueño trae sus dos sucursales.
select is(
  (select count(*)::int from public.comparativo_sucursales()),
  2,
  'la dueña ve sus dos sucursales en el comparativo'
);
select pruebas.salir();

-- Una empresa ajena no ve las estadísticas de una vacante de otra organización.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  (select count(*)::int from public.estadisticas_de_vacante(:v_neza)),
  0,
  'una empresa ajena no ve estadísticas de una vacante de otra organización'
);
select pruebas.salir();

-- El reclutador de Metepec no ve las de Neza (no atiende esa sucursal) pero sí las de la suya.
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(
  (select count(*)::int from public.estadisticas_de_vacante(:v_neza)),
  0,
  'el reclutador no ve estadísticas de una sucursal que no atiende'
);
select is(
  (select count(*)::int from public.estadisticas_de_vacante(:v_metepec)),
  1,
  'el reclutador sí ve las de su propia sucursal'
);
-- El comparativo es solo del dueño: a quien no lo es le sale vacío.
select is(
  (select count(*)::int from public.comparativo_sucursales()),
  0,
  'el comparativo de sucursales es solo para el dueño'
);
select pruebas.salir();

-- Un candidato no ve estadísticas de ninguna vacante.
select pruebas.entrar_como(:'ana', 'candidato');
select is(
  (select count(*)::int from public.estadisticas_de_vacante(:v_neza)),
  0,
  'un candidato no ve las estadísticas de una vacante'
);
select pruebas.salir();

select * from finish();
rollback;
