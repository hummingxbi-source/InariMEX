-- Parte C · video de la postulación (RN-16, D-129).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(35);
update public.postulaciones set video_uid = null;
update public.vacantes set pide_video = true, pregunta_video = '¿Por qué te interesa?' where id = :v_metepec;
create function pruebas.uid(p_n int) returns text language sql as $$ select lpad(to_hex(p_n), 32, '0') $$;
create function pruebas.por_borrar() returns text language sql as $$
  select coalesce(string_agg(ltrim(u, '0'), ',' order by u), '') from public.videos_por_borrar(1000) u where u like repeat('0', 28) || '%'
$$;

-- Permisos ------------------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.videos'::regclass), 'la tabla tiene RLS');
select ok(not has_table_privilege('authenticated', 'public.videos', 'select, insert, update, delete')
      and not has_table_privilege('anon', 'public.videos', 'select, insert, update, delete')
      and not has_table_privilege('service_role', 'public.videos', 'select, insert, update, delete'), 'nadie la toca directo');
select ok(not has_function_privilege('authenticated', 'public.anotar_video(text,uuid,uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.confirmar_video(text,uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.videos_por_borrar(integer)', 'execute')
      and not has_function_privilege('authenticated', 'public.videos_borrados(text[])', 'execute'), 'anotar, confirmar y borrar son del servidor');
select ok(not has_function_privilege('anon', 'public.puedo_grabar_video(uuid)', 'execute'), 'el visitante no pregunta');

-- Antes de grabar -----------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select is(public.puedo_grabar_video(:v_metepec), 'sin_permiso', 'una empresa no graba');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.puedo_grabar_video(:v_metepec), 'si', 'Ana puede grabar');
select is(public.puedo_grabar_video(:v_neza), 'no_pide_video', 'esta no lo pide');
select is(public.puedo_grabar_video(gen_random_uuid()), 'no_disponible', 'la que no existe, tampoco');
select is(pruebas.pista(format('select public.postularme(%L)', :v_metepec)), 'falta_video', 'sin video no se postula');
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select is(public.puedo_grabar_video(:v_metepec), 'ya_postulado', 'Bety ya se postuló');
select is(pruebas.pista(format('select public.postularme(%L)', :v_metepec)), 'ya_postulado', 'y el error es ese, no el video');
select pruebas.salir();
update public.sucursales set estado_seguridad = 'pausada' where id = :metepec;
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.puedo_grabar_video(:v_metepec), 'no_disponible', 'en pausa no se graba');
select pruebas.salir();
update public.sucursales set estado_seguridad = 'normal' where id = :metepec;

-- Grabar y postularse -------------------------------------------------------------------------------
select public.anotar_video(pruebas.uid(1), :'ana', :v_metepec);
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista(format('select public.postularme(%L)', :v_metepec)), 'falta_video', 'pedir dónde subirlo no cuenta como mandarlo');
select pruebas.salir();
select is(public.confirmar_video(pruebas.uid(1), :'bety'), false, 'nadie confirma el de otra persona');
select is(public.confirmar_video(pruebas.uid(1), :'ana'), true, 'Ana, el suyo');
select throws_ok(format('select public.anotar_video(%L, %L, %L)', pruebas.uid(1), :'bety', :v_metepec), '23505', null, 'un video no cambia de dueño');
select public.anotar_video(pruebas.uid(9), :'bety', :v_metepec), public.confirmar_video(pruebas.uid(9), :'bety');
update public.videos set creado_en = now() - interval '25 hours' where uid = pruebas.uid(1);
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista(format('select public.postularme(%L)', :v_metepec)), 'falta_video', 'ni el de hace más de un día ni el de otra persona');
select pruebas.salir();
update public.videos set creado_en = now() - interval '1 hour' where uid = pruebas.uid(1);
select public.anotar_video(pruebas.uid(2), :'ana', :v_metepec), public.confirmar_video(pruebas.uid(2), :'ana');
select public.anotar_video(pruebas.uid(3), :'ana', :v_neza), public.confirmar_video(pruebas.uid(3), :'ana');
select pruebas.entrar_como(:'ana', 'candidato');
select public.postularme(:v_metepec) as p_video \gset
select is(public.video_de_postulacion(:'p_video'), pruebas.uid(2), 'lleva el último que grabó para esa vacante');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(public.video_de_postulacion(:'p_video'), null, 'la empresa todavía no lo ve');
select public.cambiar_estado_postulacion(:'p_video', 'vista'), public.cambiar_estado_postulacion(:'p_video', 'en_revision');
select is(public.video_de_postulacion(:'p_video'), pruebas.uid(2), 'en revisión, ya');
select pruebas.salir();
select is((select video_uid from public.postulaciones where id = :'p_ana'), null, 'sin pedirlo, no se guarda');

insert into public.videos (uid, candidato_id, vacante_id)
select pruebas.uid(100 + n), :'ana', :v_neza from generate_series(1, 20) n;
insert into public.vacantes (id, organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato,
  prestaciones, municipio, estado, publicada_en, pide_video, pregunta_video)
values ('f2000000-0000-4000-8000-000000000061', :org, :neza, 'Con video', 'salud', repeat('Descripción de prueba. ', 3), 12000, 14000,
  'matutino', 'planta', '{de_ley}', 'Nezahualcóyotl', 'publicada', now(), true, '¿Por qué te interesa?');
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.puedo_grabar_video('f2000000-0000-4000-8000-000000000061'), 'demasiados', 'hay un tope por día');
select pruebas.salir();
delete from public.videos where uid > pruebas.uid(100) and uid <= pruebas.uid(120);

-- Borrar --------------------------------------------------------------------------------------------
select is(pruebas.por_borrar(), '', 'recién grabados no se borran');
update public.videos set creado_en = now() - interval '3 days';
select is(pruebas.por_borrar(), '1,3,9', 'a los dos días, los que nadie mandó');
delete from public.videos where uid in (pruebas.uid(1), pruebas.uid(3), pruebas.uid(9));
update public.vacantes set estado = 'cerrada' where id = :v_metepec;
update public.vacantes set cerrada_en = now() - interval '89 days' where id = :v_metepec;
select is(pruebas.por_borrar(), '', 'a los 89 días de cerrada se conserva');
update public.vacantes set cerrada_en = now() - interval '91 days' where id = :v_metepec;
select is(pruebas.por_borrar(), '2', 'a los 90, no');
insert into public.config (clave, valor) values ('limpieza.dias_video', '0');
select is(pruebas.por_borrar(), '', 'con 0 se apaga');
delete from public.config where clave = 'limpieza.dias_video';
insert into public.reportes (tipo, motivo, nivel, reporta_id, candidato_id, organizacion_id, relato)
select m.tipo, m.clave, m.nivel, :'encargada', :'ana', :org, 'x' from public.reporte_motivos m where m.tipo = 'candidato' limit 1;
select is(pruebas.por_borrar(), '', 'con un reporte abierto se conserva');
update public.reportes set estado = 'no_procede', nota = 'x', resuelto_en = now() where candidato_id = :'ana';

alter table public.postulaciones disable trigger postulaciones_actualizado_en;
update public.postulaciones set actualizado_en = now() - interval '100 days' where id = :'p_video';
alter table public.postulaciones enable trigger postulaciones_actualizado_en;
select is(public.videos_borrados(array[pruebas.uid(2), pruebas.uid(77)]), 1, 'cuenta los que había');
select is((select video_uid from public.postulaciones where id = :'p_video'), null, 'la postulación se queda, sin video');
select ok((select actualizado_en < now() - interval '99 days' from public.postulaciones where id = :'p_video'), 'y no parece recién movida');
select is((select detalle from public.auditoria where accion = 'limpieza.videos' order by id desc limit 1), '{"borrados": 1}'::jsonb, 'queda en la bitácora, sin cuáles');
select is(public.videos_borrados('{}'), 0, 'sin nada, no hace nada');

-- Cuentas y empresas que ya no existen: el video se queda sin dueño y sale en la siguiente limpieza.
select public.anotar_video(pruebas.uid(4), :'ana', 'f2000000-0000-4000-8000-000000000061');
delete from auth.users where id = :'ana';
select is(pruebas.por_borrar(), '4', 'al borrar la cuenta, su video se borra ese mismo día');
select public.anotar_video(pruebas.uid(5), :'bety', 'f2000000-0000-4000-8000-000000000061');
delete from public.vacantes where id = 'f2000000-0000-4000-8000-000000000061';
select is(pruebas.por_borrar(), '4,5', 'y al borrar la vacante, también');
select * from finish();
rollback;
