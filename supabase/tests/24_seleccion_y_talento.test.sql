-- Parte B · descarte, notas, base de talentos, headhunting, facturas y estadísticas (D-063).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();
select pruebas.crear_usuario('fase0-carla@pgtap.test', 'candidato') as carla \gset
insert into public.candidatos (perfil_id, municipio, sector, turnos) values (:'carla', 'Toluca', 'salud', '{matutino}');
insert into public.candidato_contacto (candidato_id, celular) values (:'carla', '5511112222');

---------------------------------------------------------------------------------------------------
-- Preguntas de descarte
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ insert into public.preguntas_descarte (vacante_id, orden, texto, respuesta_esperada) values (%L, 1, '¿Tienes cédula?', true) $$, :v_neza)),
  'ya_hay_postulantes', 'con postulantes no se agregan preguntas');
insert into public.vacantes (id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, prestaciones)
values ('f2000000-0000-4000-8000-0000000000ee', :org, 'Con preguntas', 'salud', repeat('Descripción de prueba. ', 3), 12000, 14000, 'matutino', 'planta', '{de_ley}');
insert into public.preguntas_descarte (id, vacante_id, orden, texto, respuesta_esperada) values
  ('f6000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-0000000000ee', 1, '¿Tienes cédula profesional?', true),
  ('f6000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-0000000000ee', 2, '¿Puedes trabajar de noche?', true);
select is((select count(*)::int from public.preguntas_con_respuesta('f2000000-0000-4000-8000-0000000000ee') where respuesta_esperada), 2, 'la empresa lee lo que espera');
update public.vacantes set estado = 'publicada' where id = 'f2000000-0000-4000-8000-0000000000ee';
select pruebas.salir();

select pruebas.entrar_como(:'carla', 'candidato');
select is((select count(id)::int from public.preguntas_descarte where vacante_id = 'f2000000-0000-4000-8000-0000000000ee'), 2, 'la candidata lee las preguntas');
select is(pruebas.pista($$ select respuesta_esperada from public.preguntas_descarte $$), '42501', 'pero no la respuesta que esperan');
select is((select count(*)::int from public.preguntas_con_respuesta('f2000000-0000-4000-8000-0000000000ee')), 0, 'ni con la función de la empresa');
select is(pruebas.pista($$ select public.postularme('f2000000-0000-4000-8000-0000000000ee') $$), 'faltan_respuestas', 'hay que contestarlas');
select is(pruebas.pista($$ select public.postularme('f2000000-0000-4000-8000-0000000000ee', '[{"pregunta_id":"f6000000-0000-4000-8000-000000000001","respuesta":true},{"pregunta_id":"f6000000-0000-4000-8000-000000000001","respuesta":true}]') $$), 'faltan_respuestas', 'contestar dos veces la misma no cuenta');
select public.postularme('f2000000-0000-4000-8000-0000000000ee', '[{"pregunta_id":"f6000000-0000-4000-8000-000000000001","respuesta":true},{"pregunta_id":"f6000000-0000-4000-8000-000000000002","respuesta":false}]') as p_carla \gset
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select cumple_descarte from public.resumen_postulantes('f2000000-0000-4000-8000-0000000000ee')), false, 'se postuló y la empresa ve que no cumple');

---------------------------------------------------------------------------------------------------
-- Notas y motivo de descarte: solo el equipo de la sucursal
---------------------------------------------------------------------------------------------------
select is(pruebas.pista(format($$ insert into public.postulacion_descartes (postulacion_id, motivo) values (%L, 'horario') $$, :'p_carla')), '42501', 'sin descartarla no hay motivo');
select public.cambiar_estado_postulacion(:'p_carla', 'descartado');
insert into public.postulacion_descartes (postulacion_id, motivo) values (:'p_carla', 'horario');
insert into public.notas_internas (postulacion_id, texto) values (:'p_carla', 'No puede de noche.');
select is((select autor_id from public.notas_internas), :'encargada'::uuid, 'la nota queda a su nombre');
select is(pruebas.pista(format($$ insert into public.notas_internas (postulacion_id, texto) values (%L, 'Intrusa') $$, :'p_bety')), '42501', 'no escribe en un proceso de otra sede');
select pruebas.salir();
select pruebas.entrar_como(:'carla', 'candidato');
select is((select count(*)::int from public.notas_internas) + (select count(*)::int from public.postulacion_descartes), 0, 'la candidata no ve notas ni motivo');
select is(pruebas.pista(format($$ insert into public.notas_internas (postulacion_id, texto) values (%L, 'Yo') $$, :'p_carla')), '42501', 'ni las escribe');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.notas_internas), 0, 'la otra sede no ve las notas');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Base de talentos
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.experiencias where candidato_id = :'ana'), 0, 'antes de abrirla no ve a Ana');
select is((select municipio from public.abrir_cv_de_la_base(:'ana')), 'Toluca', 'abre su CV desde la base');
select is((select count(*)::int from public.experiencias where candidato_id = :'ana'), 1, 'y lee su experiencia');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana')), 0, 'sin contacto');
select is((select count(*)::int from public.abrir_cv_de_la_base(:'ana')), 1, 'abrirlo otra vez');
select lives_ok(format($$ insert into public.listas_guardadas (sucursal_id, candidato_id) values (%L, %L) $$, :metepec, :'ana'), 'la guarda');
select public.invitar_candidato(:v_metepec, :'ana') as inv \gset
select is(pruebas.pista(format($$ select public.invitar_candidato(%L, %L) $$, :v_metepec, :'ana')), 'ya_invitado', 'no la invita dos veces a lo mismo');
select is(pruebas.pista(format($$ select public.invitar_candidato(%L, %L) $$, :v_neza, :'carla')), 'sin_permiso', 'ni a una vacante de otra sede');
select pruebas.salir();
select is((select count(*)::int from public.vistas_perfil where origen = 'base'), 1, 'abrir dos veces gasta una');
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.listas_guardadas), 0, 'la otra sede no ve a quién guardó');
select pruebas.salir();

-- Topes: vienen de config.
insert into public.config (clave, valor) values ('talento.cv_por_dia_usuario', '1'), ('invitaciones.por_semana_candidato', '1');
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(pruebas.pista(format($$ select * from public.abrir_cv_de_la_base(%L) $$, :'carla')), 'tope_diario', 'respeta el tope diario por usuario');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is(pruebas.pista(format($$ select public.invitar_candidato(%L, %L) $$, :v_ajena, :'ana')), 'tope_del_candidato', 'una persona no recibe invitaciones en exceso');
select pruebas.salir();

-- Aceptar = postularse. No da el contacto.
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.invitaciones), 1, 'Ana ve su invitación');
select public.postularme(:v_metepec) as p_ana2 \gset
select is((select estado from public.invitaciones), 'aceptada', 'al postularse queda aceptada');
select is(pruebas.pista(format($$ select public.rechazar_invitacion(%L) $$, :'inv')), 'sin_permiso', 'y ya no la rechaza');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana2')), 0, 'aceptar la invitación no da el contacto');
select pruebas.salir();

-- En gracia no se abren CV nuevos, y lo abierto se bloquea. Tampoco si la persona se oculta.
update public.organizacion_plan set estado = 'pago_pendiente' where organizacion_id = :org;
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select * from public.abrir_cv_de_la_base(%L) $$, :'bety')), 'sin_permiso', 'en gracia no abre CV de la base');
select pruebas.salir();
update public.organizacion_plan set estado = 'activo' where organizacion_id = :org;
update public.candidatos set visible = false where perfil_id = :'bety';
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select * from public.abrir_cv_de_la_base(%L) $$, :'bety')), 'sin_permiso', 'quien se ocultó no se abre');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Headhunting
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
insert into public.headhunting_solicitudes (id, organizacion_id, sucursal_id, puesto, sector, detalles)
values ('f7000000-0000-4000-8000-000000000001', :org, :neza, 'Directora médica', 'salud', 'Con experiencia en hospitales.');
update public.headhunting_solicitudes set estado = 'terna_lista';
select is((select estado from public.headhunting_solicitudes), 'recibida', 'la empresa no mueve el estado');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.headhunting_solicitudes), 0, 'el reclutador no ve headhunting');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
insert into public.headhunting_ternas (solicitud_id, posicion, nombre, resumen) values ('f7000000-0000-4000-8000-000000000001', 1, 'Persona Uno', 'Diez años de experiencia.');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.headhunting_ternas), 0, 'la terna no se ve hasta que está lista');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
update public.headhunting_solicitudes set estado = 'terna_lista';
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
update public.headhunting_ternas set respuesta = 'interesa';
select is((select respuesta from public.headhunting_ternas), 'interesa', 'lista: la ve y contesta');
select is(pruebas.pista($$ update public.headhunting_ternas set resumen = 'Otro' $$), '42501', 'sin cambiar lo que escribió Luis');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Facturas y estadísticas
---------------------------------------------------------------------------------------------------
insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal) values ('f3000000-0000-4000-8000-000000000001', :org, 'HJP010101AA1', 'Jardín', '57000');
select is(pruebas.pista(format($$ insert into public.solicitudes_factura (organizacion_id, rfc_id, pago_id, subtotal_centavos, iva_centavos)
  values (%L, 'f3000000-0000-4000-8000-000000000001', gen_random_uuid(), 100000, 16000) $$, :org)), 'rfc_sin_verificar', 'no se factura a un RFC sin verificar');
update public.organizacion_rfc set estado = 'verificado';
insert into public.solicitudes_factura (organizacion_id, rfc_id, pago_id, subtotal_centavos, iva_centavos)
values (:org, 'f3000000-0000-4000-8000-000000000001', gen_random_uuid(), 100000, 16000);
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.solicitudes_factura), 0, 'la encargada no ve cuánto se paga');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
update public.solicitudes_factura set estado = 'lista', pdf_path = 'x', xml_path = 'y';
select is((select estado from public.solicitudes_factura), 'pendiente', 'la dueña la ve, pero no la marca como lista');
select is(pruebas.pista(format($$ insert into public.solicitudes_factura (organizacion_id, rfc_id, pago_id, subtotal_centavos, iva_centavos)
  values (%L, 'f3000000-0000-4000-8000-000000000001', gen_random_uuid(), 1, 0) $$, :org)), '42501', 'ni se la inventa');
select pruebas.salir();

select pruebas.entrar_como(:'bety', 'candidato');
insert into public.vacante_vistas (vacante_id, candidato_id) values (:v_neza, :'bety');
select is(pruebas.pista(format($$ insert into public.vacante_vistas (vacante_id, candidato_id) values (%L, %L) $$, :v_neza, :'ana')), '42501', 'nadie cuenta vistas a nombre de otra persona');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select (vistas, postulaciones, por_estado)::text from public.estadisticas_vacante(:v_neza)), '(1,1,"{""enviada"": 1}")', 'estadísticas de su vacante');
select is((select count(*)::int from public.estadisticas_vacante(:v_metepec)), 0, 'no de otra sede');
select is(pruebas.pista($$ select * from public.vacante_vistas $$), '42501', 've cuántas personas, no quiénes');
select pruebas.salir();

-- Cada función de public que hace esta parte exige sesión.
select is(
  (select string_agg(p.proname, ', ') from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')), null,
  'ninguna función con permisos elevados se puede llamar sin sesión');

select * from finish();
rollback;
