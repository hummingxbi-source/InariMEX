-- Partes B y C · Fase 0: CV por sucursal, contacto con entrevista confirmada, video desde "En
-- revisión" y entrevistas (D-062). Un renglón de la matriz 6.1 a la vez.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

---------------------------------------------------------------------------------------------------
-- CV: solo la sucursal de la vacante y la dueña
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'reclutador', 'empresa');
select results_eq('select id from public.postulaciones', format('values (%L::uuid)', :'p_bety'), 'el reclutador de Metepec solo ve a quien se postuló a Metepec');
select is((select count(*)::int from public.abrir_cv(:'p_ana')), 0, 'no abre el CV de alguien de Neza');
select is((select count(*)::int from public.resumen_postulantes(:v_neza)), 0, 'ni su bandeja');
select is((select count(*)::int from public.experiencias where candidato_id = :'ana'), 0, 'ni su experiencia');
select is((select count(*)::int from public.perfiles where id = :'ana'), 0, 'ni su nombre');
select is((select count(*)::int from public.postulacion_eventos where postulacion_id = :'p_ana'), 0, 'ni su historial');
select is(pruebas.pista(format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p_ana')), 'sin_permiso', 'ni la mueve');
select pruebas.salir();

select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.postulaciones), 2, 'la dueña ve las de todas sus sedes');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is((select count(*)::int from public.postulaciones) + (select count(*)::int from public.abrir_cv(:'p_ana')), 0, 'otra empresa no ve nada');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.candidatos), 0, 'la empresa no lee candidatos directo: abrir_cv deja registro');
select is((select municipio from public.abrir_cv(:'p_ana')), 'Toluca', 'abre el CV con abrir_cv');
select is((select count(*)::int from public.abrir_cv(:'p_ana')), 1, 'otra vez en la misma hora');
select is((select count(*)::int from public.experiencias where candidato_id = :'ana'), 1, 've su experiencia');
select is(pruebas.pista($$ select cumple_descarte from public.postulaciones $$), '42501', 'el resultado del descarte no se lee de la tabla');
select is((select count(*)::int from public.vistas_perfil), 0, 'la encargada no ve el registro de quién abrió qué');
select pruebas.salir();
select is(
  (select count(*)::int from pg_proc p where p.oid = 'public.abrir_cv(uuid)'::regprocedure and 'celular' = any (p.proargnames)), 0,
  'abrir_cv no tiene una columna de celular');
select pruebas.entrar_como(:'duena', 'empresa');
select results_eq('select usuario_id, sucursal_id, origen from public.vistas_perfil',
  format($$ values (%L::uuid, %L::uuid, 'postulacion') $$, :'encargada', :neza), 'la dueña ve quién lo abrió, una vez');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista($$ select cumple_descarte from public.postulaciones $$), '42501', 'el candidato no puede ver si cumplió el descarte');
select is((select count(*)::int from public.vistas_perfil), 0, 'ni quién abrió su CV');
select is((select celular from public.candidato_contacto), '5512345678', 'sí lee su propio celular');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Video: desde "En revisión"
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista($$ select video_uid from public.postulaciones $$), '42501', 'el video no se lee de la tabla');
select is(public.video_de_postulacion(:'p_ana'), null, 'recién postulada: sin video');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select is(public.video_de_postulacion(:'p_ana'), null, 'vista: todavía no');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'llamada', now() + interval '1 day') $$, :'p_ana')), 'transicion_invalida', 'no agenda antes de pasarla a revisión');
select public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select is(public.video_de_postulacion(:'p_ana'), repeat('a', 32), 'en revisión: ya puede verlo');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(public.video_de_postulacion(:'p_ana'), null, 'la otra sede no');
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select is(public.video_de_postulacion(:'p_ana'), null, 'otro candidato tampoco');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Entrevistas y contacto
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'presencial', now() - interval '1 hour') $$, :'p_ana')), 'fecha_no_valida', 'no en el pasado');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'presencial', now() + interval '1 day', (select id from public.sucursales limit 0)) $$, :'p_ana')), 'bien', 'presencial: en la sucursal de la vacante');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'videollamada', now() + interval '1 day', null, 'https://meet.google.com.malo.com/x') $$, :'p_ana')), 'enlace_no_valido', 'un dominio que se parece a Meet no pasa');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'videollamada', now() + interval '1 day', null, 'https://malo.com/?u=zoom.us') $$, :'p_ana')), 'enlace_no_valido', 'ni Zoom escondido en la dirección');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'videollamada', now() + interval '2 days', null, 'https://us02web.zoom.us/j/123') $$, :'p_ana')), 'bien', 'segunda entrevista por Zoom');
select is((select estado from public.postulaciones), 'entrevista', 'agendar pasa la postulación a entrevista');
select is((select string_agg(numero || modalidad, ',' order by numero) from public.entrevistas), '1presencial,2videollamada', 'varias por postulación');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana')), 0, 'agendar no da el contacto');
select is((select count(*)::int from public.candidato_contacto), 0, 'ni leyendo la tabla del celular');
select is(pruebas.pista($$ update public.entrevistas set confirmada_en = now() $$), '42501', 'la empresa no la confirma por el candidato');
select id as e1 from public.entrevistas where numero = 1 \gset
select is(pruebas.pista(format($$ select public.responder_entrevista(%L, 'confirmada') $$, :'e1')), 'sin_permiso', 'ni con la función');
select pruebas.salir();

-- Un domicilio que no es de la empresa
select id as suc_ajena from public.sucursales where organizacion_id = :otra \gset
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.agendar_entrevista(%L, 'presencial', now() + interval '1 day', %L) $$, :'p_ana', :'suc_ajena')), 'domicilio_no_verificado', 'no cita en un domicilio ajeno');
select pruebas.salir();

select pruebas.entrar_como(:'bety', 'candidato');
select is((select count(*)::int from public.entrevistas), 0, 'otra candidata no ve la entrevista');
select is(pruebas.pista(format($$ select public.responder_entrevista(%L, 'confirmada') $$, :'e1')), 'sin_permiso', 'ni la contesta');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.entrevistas), 2, 'Ana ve sus dos entrevistas');
select is((select domicilio from public.sucursales where id = :neza), 'Calle Uno 1', 'y el domicilio de la cita');
select public.responder_entrevista(:'e1', 'cambio_pedido', 'Mejor en la tarde');
select is(pruebas.pista(format($$ select public.responder_entrevista(%L, 'confirmada') $$, :'e1')), 'transicion_invalida', 'si pidió otro horario, espera el nuevo');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana')), 0, 'pedir otro horario tampoco da el contacto');
select public.reprogramar_entrevista(:'e1', now() + interval '3 days');
select public.reprogramar_entrevista(:'e1', now() + interval '4 days');
select is(pruebas.pista(format($$ select public.reprogramar_entrevista(%L, now() + interval '5 days') $$, :'e1')), 'maximo_de_cambios', 'tras dos cambios, confirmar o cancelar');
select pruebas.salir();

select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista(format($$ select public.responder_entrevista(%L, 'confirmada') $$, :'e1')), 'bien', 'Ana confirma');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select results_eq(format('select * from public.contacto_de_postulante(%L)', :'p_ana'), $$ values ('5512345678', 'fase0-ana@pgtap.test') $$,
  'ahora sí ve celular y correo (RN-29)');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana')), 0, 'la otra sede no');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana')), 0, 'un candidato no usa esa función');
select pruebas.salir();

select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.candidato_contacto), 0, 'confirmada: sigue sin leer la tabla, solo por la función');
select pruebas.salir();

-- Mis postulaciones (A)
select pruebas.entrar_como(:'ana', 'candidato');
select is((select empresa_nombre from public.mis_postulaciones()), 'Hospital Jardín Pgtap Neza', 'el candidato ve de qué sucursal es');
select pruebas.salir();

-- Sucursal en pausa: se corta también el contacto ya compartido.
update public.sucursales set estado_seguridad = 'pausada' where id = :neza;
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.contacto_de_postulante(:'p_ana')), 0, 'en pausa ni la dueña ve el contacto');
select is(public.video_de_postulacion(:'p_ana'), null, 'ni el video');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.entrevistas), 2, 'Ana sigue viendo su cita, para saber que no debe ir');
select is((select vacante_abierta from public.mis_postulaciones()), false, 'y la vacante ya no sale como abierta');
select is(pruebas.pista($$ select public.responder_entrevista((select id from public.entrevistas where numero = 2), 'confirmada') $$), 'empresa_pausada', 'y no puede confirmar otra');
select pruebas.salir();
update public.sucursales set estado_seguridad = 'normal' where id = :neza;

-- Plan en disputa: ve, pero no mueve.
update public.organizacion_plan set estado = 'en_disputa' where organizacion_id = :org;
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.postulaciones), 1, 'en disputa sigue viendo a sus postulantes');
select is(pruebas.pista(format($$ select public.cambiar_estado_postulacion(%L, 'contratado') $$, :'p_ana')), 'solo_lectura', 'pero no los mueve');
select pruebas.salir();
update public.organizacion_plan set estado = 'vencido' where organizacion_id = :org;
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.terminar_entrevista(%L, 'realizada') $$, :'e1')), 'transicion_invalida', 'no marca como hecha una entrevista futura');
select is(pruebas.pista(format($$ select public.cambiar_estado_postulacion(%L, 'contratado') $$, :'p_ana')), 'bien', 'recién vencido todavía puede contestar 30 días');
select pruebas.salir();

-- Si el candidato se retira, se cancelan sus citas y se corta todo.
update public.organizacion_plan set estado = 'activo' where organizacion_id = :org;
select pruebas.entrar_como(:'reclutador', 'empresa');
select public.cambiar_estado_postulacion(:'p_bety', 'vista');
select public.cambiar_estado_postulacion(:'p_bety', 'en_revision');
select public.agendar_entrevista(:'p_bety', 'llamada', now() + interval '1 day') as e3 \gset
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select public.responder_entrevista(:'e3', 'confirmada');
select public.cambiar_estado_postulacion(:'p_bety', 'retirada');
select is((select estado from public.entrevistas where id = :'e3'), 'cancelada', 'al retirarse se cancela su entrevista');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.contacto_de_postulante(:'p_bety')) + (select count(*)::int from public.abrir_cv(:'p_bety')), 0, 'y la empresa pierde contacto y CV');
select pruebas.salir();

select * from finish();
rollback;
