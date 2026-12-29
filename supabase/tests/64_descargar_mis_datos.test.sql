-- Parte C · descargar mis datos (RF-06, D-121).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(24);
update public.perfiles set nombre = 'Ana Descarga' where id = :'ana';
update public.perfiles set nombre = 'Bety Secreta' where id = :'bety';
insert into public.notas_internas (postulacion_id, autor_id, texto) values (:'p_ana', :'encargada', 'NOTA INTERNA');
insert into public.reportes (tipo, motivo, nivel, reporta_id, vacante_id, organizacion_id, relato)
select m.tipo, m.clave, m.nivel, :'ana', :v_neza, :org, 'Mi relato' from public.reporte_motivos m where m.tipo = 'vacante' limit 1;
insert into public.reportes (tipo, motivo, nivel, reporta_id, candidato_id, organizacion_id, relato)
select m.tipo, m.clave, m.nivel, :'encargada', :'ana', :org, 'ME REPORTARON' from public.reporte_motivos m where m.tipo = 'candidato' limit 1;
insert into public.candidato_ubicacion (candidato_id, codigo_postal, colonia) values (:'ana', '57000', 'Colonia de Ana'), (:'bety', '57100', 'COLONIA DE BETY');
update public.candidatos set campos_sector = '{"guardias": true, "esquemaGuardia": ["12x36"], "area": ["terapia_intensiva"]}' where perfil_id = :'ana';
insert into public.mensajes (postulacion_id, organizacion_id, autor_id, autor_rol, texto)
values (:'p_ana', :org, :'encargada', 'empresa', 'Hola desde la empresa'), (:'p_ana', :org, :'ana', 'candidato', 'Hola desde Ana');
insert into public.cv_versiones (candidato_id, huella, diseno, contenido) values (:'ana', repeat('a', 64), 'moderno', '{}'), (:'bety', repeat('b', 64), 'compacto', '{}');
insert into public.cv_compras (candidato_id, version_id, monto_centavos) select candidato_id, id, 4900 from public.cv_versiones where candidato_id in (:'ana', :'bety');
insert into public.candidato_empresas_ocultas (candidato_id, organizacion_id) values (:'ana', :org);
insert into public.candidato_sigue_buscando (candidato_id, preguntado_en) values (:'ana', '2026-01-15 18:00+00');
insert into public.encuestas_entrevista (postulacion_id, organizacion_id, se_hizo) values (:'p_ana', :org, 'empresa_no_llego'), (:'p_bety', :org, 'no_fui');

select ok(not has_function_privilege('anon', 'public.mis_datos()', 'execute'), 'el visitante no la llama');
select ok(not has_function_privilege('service_role', 'public.mis_datos()', 'execute'), 'ni la llave de servicio');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista('select public.mis_datos()'), 'sin_permiso', 'un administrador no tiene esta pantalla');
select pruebas.salir();

select pruebas.entrar_como(:'ana', 'candidato');
select public.mis_datos()::text as de_ana \gset
select pruebas.salir();
select ok(:'de_ana' like '%Ana Descarga%' and :'de_ana' like '%fase0-ana@pgtap.test%', 'trae su nombre y su correo');
select ok(:'de_ana' like '%5512345678%' and :'de_ana' like '%Hospital Ficticio%', 'su celular y su experiencia');
select ok(:'de_ana' like '%Hospital Jardín Pgtap%', 'sus postulaciones');
select ok(:'de_ana' like '%57000%' and :'de_ana' like '%Colonia de Ana%' and :'de_ana' like '%terapia intensiva%', 'dónde vive y lo propio de su sector');
select ok(:'de_ana' like '%Hola desde Ana%' and :'de_ana' like '%Hola desde la empresa%', 'sus mensajes, los dos lados');
select ok(:'de_ana' like '%CV en PDF, diseño Moderno%' and :'de_ana' like '%49.00%' and :'de_ana' not like '%diseño Compacto%', 'lo que compró, y solo lo suyo');
select ok(:'de_ana' ~ 'ocultaste tu CV[^]]*Hospital Jardín Pgtap', 'a qué empresas les ocultó su CV');
select ok(:'de_ana' like '%2026-01-15%', 'cuándo le preguntamos si sigue buscando');
select ok(:'de_ana' like '%la empresa no llegó%' and :'de_ana' not like '%no fuiste%', 'lo que contestó de su entrevista, y solo lo suyo');
select ok(:'de_ana' like '%Mi relato%', 'los reportes que hizo');
select ok(:'de_ana' not like '%Bety Secreta%' and :'de_ana' not like '%5587654321%' and :'de_ana' not like '%COLONIA DE BETY%', 'nada de otra candidata');
select ok(:'de_ana' not like '%NOTA INTERNA%', 'ni las notas de la empresa');
select ok(:'de_ana' not like '%ME REPORTARON%', 'ni que alguien la reportó');
select ok(:'de_ana' not like '%Tu lugar en la empresa%', 'ni secciones de empresa');
select is((select count(*)::int from public.auditoria where accion = 'cuenta.datos' and actor_id = :'ana'), 1, 'queda en la bitácora');

select pruebas.entrar_como(:'encargada', 'empresa');
select public.mis_datos()::text as de_encargada \gset
select pruebas.salir();
select ok(:'de_encargada' like '%5500000002%' and :'de_encargada' like '%Tu lugar en la empresa%', 'la empresa ve su lugar');
select ok(:'de_encargada' like '%Hola desde la empresa%' and :'de_encargada' not like '%Hola desde Ana%', 'y solo los mensajes que escribió');
select ok(:'de_encargada' not like '%ocultaste tu CV%' and :'de_encargada' not like '%2026-01-15%' and :'de_encargada' not like '%la empresa no llegó%', 'la empresa no se entera de que la ocultaron ni de lo que contestaron');
select ok(:'de_encargada' not like '%Tu CV%', 'y no secciones de candidato');
select ok(:'de_encargada' not like '%Ana Descarga%' and :'de_encargada' not like '%5500000001%', 'ni datos de candidatos o de su equipo');

-- ¿Falló al agregar una tabla? Si guarda datos de la persona, súmala a mis_datos(); luego agrégala aquí.
select set_eq(
  $$ select c.conrelid::regclass::text || '.' || a.attname
       from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace
        and c.confrelid in ('auth.users'::regclass, 'public.perfiles'::regclass, 'public.candidatos'::regclass, 'public.postulaciones'::regclass) $$,
  array['avisos.perfil_id', 'cambios_por_revisar.creado_por', 'candidato_contacto.candidato_id', 'candidato_ubicacion.candidato_id', 'candidatos.perfil_id',
    'certificaciones.candidato_id', 'config.actualizado_por', 'consentimientos.usuario_id', 'correo_outbox.perfil_id',
    'candidato_empresas_ocultas.candidato_id', 'candidato_sigue_buscando.candidato_id', 'cv_compras.candidato_id', 'cv_versiones.candidato_id',
    'dispositivos.perfil_id', 'encuestas_entrevista.postulacion_id',
    'entrevistas.creada_por', 'entrevistas.postulacion_id', 'experiencias.candidato_id', 'formaciones.candidato_id',
    'headhunting_seguimiento.autor_id', 'headhunting_solicitudes.creada_por', 'headhunting_ternas.candidato_id', 'invitaciones.candidato_id',
    'invitaciones.creada_por', 'invitaciones_equipo.creada_por', 'mensajes.autor_id', 'mensajes.postulacion_id', 'listas_guardadas.candidato_id',
    'listas_guardadas.guardado_por', 'miembros.perfil_id', 'notas_internas.autor_id', 'notas_internas.postulacion_id',
    'perfiles.id', 'postulacion_descartes.creado_por', 'postulacion_descartes.postulacion_id',
    'postulacion_eventos.postulacion_id', 'postulaciones.candidato_id', 'preferencias_aviso.perfil_id',
    'preregistros_importados.usuario_id', 'resumen_vacantes.perfil_id', 'reporte_correcciones.hecha_por', 'reporte_respuestas.creado_por', 'reportes.candidato_id', 'reportes.reporta_id', 'reportes.resuelto_por',
    'seguridad_eventos.actor_id', 'solicitudes_acceso.perfil_id', 'vacante_vistas.candidato_id',
    'vacantes_guardadas.candidato_id', 'verificaciones.revisor_id', 'videos.candidato_id', 'vistas_perfil.candidato_id',
    'vistas_perfil.postulacion_id', 'vistas_perfil.usuario_id'],
  'cada tabla ligada a una persona ya se decidió si va en la descarga');

select * from finish();
rollback;
