-- Parte B · Fase 4 (EMPRESA-CIERRE 4.5): la tasa de respuesta de la organización. Cuenta las
-- postulaciones de los últimos 30 días y cuántas movió la empresa fuera de "enviada". Lo ve un
-- miembro de la empresa; un candidato no. Solo conteos de la propia organización.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(5);

-- La dueña responde a la postulación de Ana (la marca vista). La de Bety queda sin responder.
select pruebas.entrar_como(:'duena', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select is(
  (select total from public.tasa_de_respuesta()),
  2,
  'cuenta las dos postulaciones de los últimos 30 días de la organización'
);
select is(
  (select respondidas from public.tasa_de_respuesta()),
  1,
  'cuenta como respondida la que la empresa movió'
);
select is(
  (select porcentaje from public.tasa_de_respuesta()),
  50,
  'el porcentaje es respondidas entre total'
);
select pruebas.salir();

-- Otra empresa solo ve lo suyo (su organización no tiene postulaciones): total 0, sin ver las ajenas.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  (select total from public.tasa_de_respuesta()),
  0,
  'una empresa no ve las postulaciones de otra en su tasa'
);
select pruebas.salir();

-- Un candidato no obtiene tasa (no es miembro de ninguna empresa).
select pruebas.entrar_como(:'ana', 'candidato');
select is(
  (select count(*)::int from public.tasa_de_respuesta()),
  0,
  'un candidato no ve ninguna tasa de respuesta'
);
select pruebas.salir();

select * from finish();
rollback;
