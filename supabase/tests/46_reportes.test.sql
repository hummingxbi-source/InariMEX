-- Parte C · reportes (RF-82, RF-100, D-096).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(39);
select pruebas.crear_usuario('fase0-carla@pgtap.test', 'candidato') as carla \gset
update public.vacantes set publicada_en = now() where id = :v_neza;

create function pruebas.motivos(tipo text, id uuid) returns int language sql as $$
  select jsonb_array_length(public.opciones_de_reporte(tipo, id) -> 'motivos') $$;
create function pruebas.reportar(tipo text, id uuid, motivo text, relato text default 'Esto pasó', fecha date default null)
returns text language sql as $$ select pruebas.pista(format('select public.reportar(%L, %L, %L, %L, %L)', tipo, id, motivo, relato, fecha)) $$;
grant execute on function pruebas.motivos, pruebas.reportar to authenticated;

-- Quién puede reportar qué ----------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.reportar(text,uuid,text,text,date)', 'execute'), 'sin cuenta no se reporta');
select ok(not has_table_privilege('authenticated', 'public.reportes', 'insert, update, delete'), 'nadie escribe directo en la tabla');
select ok(not has_table_privilege('authenticated', 'public.reporte_motivos', 'insert, update, delete'), 'ni en los motivos');

select pruebas.entrar_como(:'carla', 'candidato');
select is(pruebas.motivos('vacante', :v_neza), 7, 'quien no se postuló solo ve los motivos de la vacante');
select is(pruebas.reportar('vacante', :v_neza, 'mal_trato'), 'motivo_invalido', 'y no puede reportar un trato que no tuvo');
select is(pruebas.reportar('vacante', :v_neza, 'no_me_contrataron'), 'motivo_invalido', 'los motivos son cerrados');
select is(pruebas.reportar('vacante', :v_neza, 'oferta_falsa', fecha => current_date + 3), 'fecha_futura', 'no pasó en el futuro');
select is(pruebas.reportar('vacante', :v_neza, 'oferta_falsa', '   '), '23514', 'hay que contar qué pasó');
select is(pruebas.reportar('candidato', :'p_ana', 'candidato_amenazas'), 'no_reportable', 'un candidato no reporta a otro');
select is(pruebas.reportar('vacante', gen_random_uuid(), 'oferta_falsa'), 'no_reportable', 'ni algo que no existe');
select is(pruebas.reportar('vacante', :v_neza, 'oferta_falsa'), 'bien', 'una vacante sospechosa la reporta cualquier candidato');
select is(pruebas.reportar('vacante', :v_neza, 'dinero'), 'ya_reportado', 'una vez mientras siga abierto');
select is((public.opciones_de_reporte('vacante', :v_neza) ->> 'ya_reportado')::boolean, true, 'y la pantalla lo sabe');
select is((select count(*)::int from public.reportes), 0, 'quien reporta no lee la tabla');
select pruebas.salir();

select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.motivos('vacante', :v_neza), 18, 'quien se postuló los ve todos');
select is(pruebas.reportar('vacante', :v_neza, 'acoso'), 'bien', 'y puede reportar un trato');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.reportar('candidato', :'p_ana', 'candidato_datos_falsos'), 'bien', 'la encargada reporta a quien se postuló a su sucursal');
select is(pruebas.reportar('candidato', :'p_bety', 'candidato_datos_falsos'), 'no_reportable', 'no a quien se postuló a otra');
select is(pruebas.reportar('vacante', :v_neza, 'oferta_falsa'), 'no_reportable', 'una empresa no reporta vacantes');
select is((select count(*)::int from public.reportes), 0, 'la empresa no ve los reportes en su contra');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is(pruebas.reportar('candidato', :'p_ana', 'candidato_datos_falsos'), 'no_reportable', 'otra empresa tampoco');
select pruebas.salir();

insert into public.config (clave, valor) values ('reportes.por_dia', '1') on conflict (clave) do update set valor = '1';
select pruebas.entrar_como(:'carla', 'candidato');
select is(pruebas.reportar('vacante', :v_metepec, 'oferta_falsa'), 'demasiados_reportes', 'hay un tope por día');
select pruebas.salir();

-- El panel ---------------------------------------------------------------------------------------------
select id as r_ana from public.reportes where reporta_id = :'ana' \gset
select id as r_carla from public.reportes where reporta_id = :'carla' \gset
select id as r_enc from public.reportes where reporta_id = :'encargada' \gset
select is((select count(*)::int from privado.pendientes_admin() where clave in ('reporte:' || :'r_ana', 'reporte:' || :'r_carla') and tipo = 'reporte_peligro'),
  2, 'los de peligro llegan al correo de pendientes');
select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.pista(format('select public.ver_reporte(%L)', :'r_ana')), 'sin_permiso', 'la empresa no lo abre');
select is(pruebas.pista(format('select public.resolver_reporte(%L, false, %L)', :'r_ana', 'x')), 'sin_permiso', 'ni lo resuelve');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from public.reportes), 0, 'un administrador sin segundo factor no los lee');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(public.ver_reporte(:'r_ana') #>> '{vacante,nombre}', 'Enfermera Neza', 'el administrador ve de qué es');
select is((public.ver_reporte(:'r_ana') ->> 'otros')::int, 1, 'y si otra persona reportó la misma sucursal');
select is(pruebas.pista(format('select public.resolver_reporte(%L, true, %L)', :'r_ana', ' ')), 'falta_motivo', 'cerrar pide una nota');
select is(pruebas.pista(format('select public.resolver_reporte(%L, true, %L, %L)', :'r_ana', 'Hablé con ella', 'Cuiden el trato')), 'bien', 'lo cierra');
select is(pruebas.pista(format('select public.resolver_reporte(%L, false, %L)', :'r_ana', 'x')), 'transicion_invalida', 'solo una vez');
select pruebas.salir();
select is((select array_agg(c.perfil_id order by c.perfil_id) from public.correo_outbox c where c.tipo = 'reporte_resuelto'
    and c.perfil_id in (select m.perfil_id from public.miembros m where m.organizacion_id = :org)),
  (select array_agg(x order by x) from unnest(array[:'duena', :'encargada']::uuid[]) x), 'el mensaje llega a la dueña y a la encargada de esa sucursal');
select ok(not exists (select 1 from public.correo_outbox c where c.tipo = 'reporte_resuelto'
  and (c.datos::text like '%' || :'ana' || '%' or c.datos::text ilike '%Hablé%')), 'sin quién reportó ni la nota interna');
select is((select string_agg(distinct accion, ' ' order by accion) from public.auditoria where recurso_id = :'r_ana'),
  'reporte.crear reporte.resolver', 'todo queda en la bitácora');
select ok(not exists (select 1 from public.auditoria where recurso_id = :'r_ana' and detalle::text like '%Esto pasó%'), 'sin lo que contó');

-- Borrar cuentas y empresas ---------------------------------------------------------------------------
delete from auth.users where id in (:'ana', :'carla');
select is((select relato from public.reportes where id = :'r_ana'), null, 'cerrado: se va lo que escribió quien borró su cuenta');
select is((select relato || coalesce(reporta_id::text, '') from public.reportes where id = :'r_carla'), 'Esto pasó', 'abierto: se conserva, sin quién fue');

update public.organizaciones set estado_seguridad = 'cierre_solicitado', cierre_solicitado_en = now() - interval '200 days' where id = :org;
update public.reportes set estado = 'no_procede', nota = 'x', resuelto_en = now() where id = :'r_enc';
update public.postulaciones set video_uid = null where organizacion_id = :org;
select ok(:org not in (select privado.empresas_por_borrar()), 'una empresa con un reporte abierto no se borra');
update public.reportes set estado = 'no_procede', nota = 'x', resuelto_en = now() where id = :'r_carla';
select ok(:org in (select privado.empresas_por_borrar()), 'ya resuelto, sí');
select * from finish();
rollback;
