-- Parte A · las entrevistas de una postulación, como las ve el candidato (RF-43, D-182).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(16);

select pruebas.entrar_como(:'duena', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.agendar_entrevista(:'p_ana', 'presencial', now() + interval '3 days', p_quien_recibe => 'Laura') as e1 \gset
select public.agendar_entrevista(:'p_ana', 'videollamada', now() + interval '5 days',
  p_enlace => 'https://meet.google.com/abc-defg-hij') as e2 \gset
select pruebas.salir();

select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.mis_entrevistas(:'p_ana')), 2, 'todas las de la postulación');
select is((select domicilio || '|' || sucursal || '|' || quien_recibe from public.mis_entrevistas(:'p_ana') where id = :'e1'),
  'Calle Uno 1, Nezahualcóyotl, CP 57000|Neza|Laura', 'a dónde ir y quién recibe');
select is((select enlace from public.mis_entrevistas(:'p_ana') where id = :'e2'),
  'https://meet.google.com/abc-defg-hij', 'o el enlace');
select is((select domicilio from public.mis_entrevistas(:'p_ana') where id = :'e2'), null, 'una videollamada no lleva domicilio');
select ok((select bool_and(puede_pedir_cambio) from public.mis_entrevistas(:'p_ana')), 'puede pedir otra hora');
select pruebas.salir();

-- La vacante se cierra después de citarla.
update public.vacantes set estado = 'cerrada' where id = :v_neza;
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.sucursales where id = :neza), 0, 'la sucursal ya no se puede leer');
select ok((select domicilio is not null from public.mis_entrevistas(:'p_ana') where id = :'e1'), 'pero sabe a dónde ir');
select pruebas.salir();
update public.vacantes set estado = 'publicada' where id = :v_neza;

-- Dos cambios de hora: la empresa ya no la puede mover.
update public.entrevistas set cambios_horario = 2 where id = :'e1';
select pruebas.entrar_como(:'ana', 'candidato');
select ok((select not puede_pedir_cambio from public.mis_entrevistas(:'p_ana') where id = :'e1'),
  'tras dos cambios ya no se pide otra hora');
select public.responder_entrevista(:'e2', 'cambio_pedido');
select ok((select not puede_pedir_cambio from public.mis_entrevistas(:'p_ana') where id = :'e2'), 'ni si ya la pidió');
select pruebas.salir();

-- En pausa por un reporte.
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('vacante', :v_neza, 'pausada', 'Engaño');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select ok((select bool_and(en_pausa) from public.mis_entrevistas(:'p_ana')), 'dice que está en pausa');
select ok((select bool_and(domicilio is null and enlace is null) from public.mis_entrevistas(:'p_ana')),
  'y no dice a dónde ir ni a dónde conectarse');
select pruebas.salir();

-- Quién pregunta.
select pruebas.entrar_como(:'bety', 'candidato');
select is((select count(*)::int from public.mis_entrevistas(:'p_ana')), 0, 'otra persona no ve las de Ana');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.mis_entrevistas(:'p_ana')), 0, 'la empresa tampoco las lee por aquí');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.mis_entrevistas(:'p_ana')), 0, 'ni un administrador');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.mis_entrevistas(uuid)', 'execute'), 'sin sesión no se puede preguntar');
select ok(not has_function_privilege('service_role', 'public.mis_entrevistas(uuid)', 'execute'), 'ni con la llave de servicio');

select * from finish();
rollback;
