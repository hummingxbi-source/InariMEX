-- Parte C · lo que la empresa contesta a un reporte llega al administrador (D-145).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(22);

select pruebas.entrar_como(:'ana', 'candidato');
select public.reportar('vacante', :v_neza, 'oferta_falsa', 'Creo que la oferta es falsa');
select pruebas.salir();
select id as rep from public.reportes where reporta_id = :'ana' \gset
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.resolver_reporte(:'rep', true, 'Revisado');
select is(public.ver_reporte(:'rep') -> 'respuestas', '[]'::jsonb, 'sin respuesta todavía');
select is((select count(*)::int from public.respuestas_por_revisar() where id = :'rep'), 0, 'no hay nada que leer');
select pruebas.salir();

select pruebas.entrar_como(:'duena', 'empresa');
select public.responder_reporte(:'rep', 'El domicilio es Calle Uno');
select is(pruebas.pista('select * from public.respuestas_por_revisar()'), 'sin_permiso', 'la empresa no ve la lista');
select is(pruebas.pista(format('select public.revisar_respuesta(%L, %L)', :'rep', gen_random_uuid())), 'sin_permiso', 'ni la marca');
select pruebas.salir();
select id as r1 from public.reporte_respuestas where reporte_id = :'rep' \gset
-- Todo pasa en la misma transacción: sin esto las dos tendrían la misma hora.
update public.reporte_respuestas set creado_en = now() - interval '2 hours' where id = :'r1';

select ok(exists (select 1 from privado.pendientes_admin() where clave = 'respuesta:' || :'r1' and tipo = 'respuesta_reporte'),
  'entra a lo que se avisa por correo');
select pruebas.entrar_como(:'admin', 'admin');
select is(pruebas.pista('select * from public.respuestas_por_revisar()'), 'sin_permiso', 'sin segundo factor no se ve');
select is(pruebas.pista(format('select public.revisar_respuesta(%L, %L)', :'rep', :'r1')), 'sin_permiso', 'ni se marca');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista('select * from public.respuestas_por_revisar()'), 'sin_permiso', 'quien reportó tampoco la ve');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.respuestas_por_revisar()', 'execute')
  and not has_function_privilege('anon', 'public.revisar_respuesta(uuid, uuid)', 'execute'), 'sin cuenta, nada');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select empresa_id from public.respuestas_por_revisar() where id = :'rep'), :org::uuid, 'el administrador la tiene por revisar');
select is(public.ver_reporte(:'rep') #>> '{respuestas,0,texto}', 'El domicilio es Calle Uno', 'y la lee en el reporte');
select is(public.ver_reporte(:'rep') #>> '{respuestas,0,nueva}', 'true', 'como nueva');
select is(pruebas.pista(format('select public.revisar_respuesta(%L, %L)', gen_random_uuid(), :'r1')), 'transicion_invalida', 'no vale para otro reporte');
select pruebas.salir();

-- Llega otra mientras lee la primera.
select pruebas.entrar_como(:'encargada', 'empresa');
select public.responder_reporte(:'rep', 'Y esta es la foto de la fachada');
select pruebas.salir();
select id as r2 from public.reporte_respuestas where reporte_id = :'rep' and id <> :'r1' \gset
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format('select public.revisar_respuesta(%L, %L)', :'rep', :'r1')), 'bien', 'marca la que leyó');
select is((select count(*)::int from public.respuestas_por_revisar() where id = :'rep'), 1, 'la que llegó después sigue pendiente');
select is((select string_agg(e ->> 'nueva', ' ' order by n) from jsonb_array_elements(public.ver_reporte(:'rep') -> 'respuestas') with ordinality t(e, n)),
  'false true', 'en orden, y solo la última es nueva');
select is(pruebas.pista(format('select public.revisar_respuesta(%L, %L)', :'rep', :'r2')), 'bien', 'marca la segunda');
select is(pruebas.pista(format('select public.revisar_respuesta(%L, %L)', :'rep', :'r1')), 'transicion_invalida', 'no se regresa');
select is((select count(*)::int from public.respuestas_por_revisar() where id = :'rep'), 0, 'ya no espera');
select pruebas.salir();
select ok(not exists (select 1 from privado.pendientes_admin() where clave like 'respuesta:%' and clave in ('respuesta:' || :'r1', 'respuesta:' || :'r2')), 'ni se avisa');
select is((select count(*)::int from public.auditoria where recurso_id = :'rep' and accion = 'reporte.revisar_respuesta'), 2, 'queda en la bitácora');
select ok(not exists (select 1 from public.auditoria where recurso_id = :'rep' and detalle::text like '%Calle Uno%'), 'sin lo que escribió');
select * from finish();
rollback;
