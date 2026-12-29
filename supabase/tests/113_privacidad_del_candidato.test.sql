-- Parte A · ocultarse de una empresa, cuántas vieron su CV y "¿Sigues buscando?" (D-048, D-188).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(52);

---------------------------------------------------------------------------------------------------
-- Permisos
---------------------------------------------------------------------------------------------------
select ok(
  not has_table_privilege('authenticated', t, 'select') and not has_table_privilege('authenticated', t, 'insert')
  and not has_table_privilege('authenticated', t, 'delete') and not has_table_privilege('anon', t, 'select')
  and not has_table_privilege('service_role', t, 'select'), 'nadie toca directo ' || t)
  from unnest(array['public.candidato_empresas_ocultas', 'public.candidato_sigue_buscando']) t;
select ok(not has_function_privilege('anon', f, 'execute'), 'el visitante no llama a ' || f)
  from unnest(array['public.mis_empresas_ocultas()', 'public.buscar_empresas_para_ocultar(text)',
    'public.ocultar_mi_cv_a(uuid)', 'public.volver_a_mostrar_mi_cv_a(uuid)', 'public.empresas_que_vieron_mi_cv()',
    'public.pregunta_de_busqueda()', 'public.responder_si_busco(boolean)']) f;
select ok(not has_function_privilege('authenticated', 'public.preguntar_si_siguen_buscando(timestamptz, integer)', 'execute'),
  'la tarea no la corre nadie con sesión');
select ok(has_function_privilege('service_role', 'public.preguntar_si_siguen_buscando(timestamptz, integer)', 'execute'),
  'la corre el servidor');

---------------------------------------------------------------------------------------------------
-- Ocultarse de una empresa
---------------------------------------------------------------------------------------------------
update public.organizaciones set marca = 'Grupo Ñandú Pgtap' where id = :otra;
insert into public.organizaciones (nombre_comercial, tipo, sector, municipio)
values ('Jardín Sin Verificar Pgtap', 'pyme', 'salud', 'Toluca') returning id as sin_verificar \gset

select pruebas.entrar_como(:'ana', 'candidato');
select results_eq($$ select nombre from public.buscar_empresas_para_ocultar('jardin') where nombre like '%Pgtap' $$,
  array['Hospital Jardín Pgtap'], 'busca sin acentos y solo entre las verificadas');
select results_eq($$ select nombre from public.buscar_empresas_para_ocultar('pgtap  hospital') $$,
  array['Hospital Jardín Pgtap'], 'con varias palabras, en cualquier orden');
select results_eq($$ select nombre from public.buscar_empresas_para_ocultar(' ÑANDÚ ') $$,
  array['Empresa Ajena Pgtap'], 'también por la marca');
select is_empty($$ select 1 from public.buscar_empresas_para_ocultar('j') $$, 'con una sola letra no busca');
select is_empty($$ select 1 from public.buscar_empresas_para_ocultar(null) $$, 'ni sin texto');
select is_empty($$ select 1 from public.buscar_empresas_para_ocultar('%%') $$, 'los comodines no enseñan todas');
select ok((select count(*) <= 10 from public.buscar_empresas_para_ocultar('a ')), 'regresa hasta 10');

select is(pruebas.pista(format('select public.ocultar_mi_cv_a(%L)', :org)), 'bien', 'oculta su CV a una empresa');
select is(pruebas.pista(format('select public.ocultar_mi_cv_a(%L)', :org)), 'bien', 'dos toques no fallan');
select results_eq('select nombre from public.mis_empresas_ocultas()', array['Hospital Jardín Pgtap'],
  'la ve en su lista, una sola vez');
select is_empty($$ select 1 from public.buscar_empresas_para_ocultar('jardin') where nombre like '%Pgtap' $$,
  'ya no sale al buscar');
select is(pruebas.pista($$ select public.ocultar_mi_cv_a('00000000-0000-4000-8000-000000000000') $$), 'no_existe',
  'una empresa inventada no');
select is(pruebas.pista(format('select public.ocultar_mi_cv_a(%L)', :'sin_verificar')), 'no_existe', 'ni una sin verificar');
select pruebas.salir();

select pruebas.entrar_como(:'bety', 'candidato');
select is_empty('select 1 from public.mis_empresas_ocultas()', 'otra candidata no ve las de Ana');
select public.volver_a_mostrar_mi_cv_a(:org);
select pruebas.salir();
select ok(privado.oculto_para(:'ana', :org) and not privado.oculto_para(:'bety', :org), 'ni las puede quitar');

select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format('select public.ocultar_mi_cv_a(%L)', :otra)), 'sin_permiso', 'una empresa no oculta CV');
select is_empty($$ select 1 from public.buscar_empresas_para_ocultar('pgtap') $$, 'ni busca empresas aquí');
select is_empty('select 1 from public.mis_empresas_ocultas()', 'ni se entera de quién se le ocultó');
select pruebas.salir();

-- El tope de 30.
insert into public.organizaciones (nombre_comercial, tipo, sector, municipio, estado_verificacion)
select 'Relleno Pgtap ' || n, 'pyme', 'salud', 'Toluca', 'verificada' from generate_series(1, 29) n;
insert into public.candidato_empresas_ocultas (candidato_id, organizacion_id)
select :'ana', id from public.organizaciones where nombre_comercial like 'Relleno Pgtap%';
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista(format('select public.ocultar_mi_cv_a(%L)', :otra)), 'demasiadas', 'hasta 30 empresas');
select is(pruebas.pista(format('select public.ocultar_mi_cv_a(%L)', :org)), 'bien', 'repetir una que ya está no cuenta');
select public.volver_a_mostrar_mi_cv_a(:org);
select ok(not exists (select 1 from public.mis_empresas_ocultas() where id = :org), 'se puede volver a mostrar');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Cuántas empresas vieron su CV
---------------------------------------------------------------------------------------------------
insert into public.vistas_perfil (organizacion_id, sucursal_id, usuario_id, candidato_id, origen, creado_en) values
  (:org, :neza, :'encargada', :'ana', 'base', now()), (:org, :neza, :'duena', :'ana', 'base', now() - interval '2 days'),
  (:otra, null, :'ajena', :'ana', 'base', now() - interval '6 days'),
  (:otra, null, :'ajena', :'bety', 'base', now() - interval '8 days');
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.empresas_que_vieron_mi_cv(), 2, 'dos personas de una empresa cuentan como una');
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select is(public.empresas_que_vieron_mi_cv(), 0, 'lo de hace más de 7 días ya no cuenta');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(public.empresas_que_vieron_mi_cv(), 0, 'a una empresa no le dice nada');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- "¿Sigues buscando?"
---------------------------------------------------------------------------------------------------
-- Solo Ana y Bety: la semilla no estorba.
update public.candidatos set visible = perfil_id in (:'ana', :'bety');
update auth.users set email_confirmed_at = now() where id in (:'ana', :'bety');

select is_empty($$ select * from public.preguntar_si_siguen_buscando(now() + interval '59 days') $$, 'a los 59 días no pregunta');
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.pregunta_de_busqueda(), null, 'y no hay nada que contestar');
select lives_ok('select public.responder_si_busco(false)', 'contestar sin pregunta no falla');
select pruebas.salir();
select ok((select visible from public.candidatos where perfil_id = :'ana'), 'ni cambia nada');

-- Bety entró a la app hace poco.
insert into auth.sessions (id, user_id, created_at) values (gen_random_uuid(), :'bety', now() + interval '30 days');
update public.candidatos set sector = null where perfil_id = :'ana';
select is_empty($$ select * from public.preguntar_si_siguen_buscando(now() + interval '61 days') $$, 'ni a quien no ha empezado su CV');
update public.candidatos set sector = 'salud' where perfil_id = :'ana';
select results_eq($$ select * from public.preguntar_si_siguen_buscando(now() + interval '61 days') $$,
  format('select %L::uuid', :'ana'), 'a los 61 pregunta a quien no ha hecho nada');
select is_empty($$ select * from public.preguntar_si_siguen_buscando(now() + interval '61 days') $$, 'una sola vez');
select is_empty($$ select * from public.preguntar_si_siguen_buscando(now() + interval '89 days') $$, 'sin repetir la pregunta');
select ok((select visible from public.candidatos where perfil_id = :'ana'), 'sin contestar sigue visible: ocultar está apagado');

insert into public.config (clave, valor, descripcion) values ('busqueda.dias_para_ocultar', '14', 'Prueba')
  on conflict (clave) do update set valor = excluded.valor;
select count(*) from public.preguntar_si_siguen_buscando(now() + interval '74 days');
select ok((select visible from public.candidatos where perfil_id = :'ana'), 'prendido, a los 13 días todavía no');
select count(*) from public.preguntar_si_siguen_buscando(now() + interval '76 days');
select ok(not (select visible from public.candidatos where perfil_id = :'ana'), 'a los 15 sin contestar deja de salir en la base');

select pruebas.entrar_como(:'ana', 'candidato');
select is(public.pregunta_de_busqueda(), 'oculto', 'al volver se entera');
select public.responder_si_busco(true);
select is(public.pregunta_de_busqueda(), null, 'contesta y ya no se le pregunta');
select pruebas.salir();
select ok((select visible from public.candidatos where perfil_id = :'ana'), 'con "sí" vuelve a salir');

-- Bety sí volvió después de la pregunta: no se le oculta, aunque no conteste.
select count(*) from public.preguntar_si_siguen_buscando(now() + interval '95 days');
insert into auth.sessions (id, user_id, created_at) values (gen_random_uuid(), :'bety', now() + interval '96 days');
select count(*) from public.preguntar_si_siguen_buscando(now() + interval '120 days');
select ok((select visible from public.candidatos where perfil_id = :'bety'), 'a quien volvió a entrar no se le oculta');
select pruebas.entrar_como(:'bety', 'candidato');
select is(public.pregunta_de_busqueda(), 'preguntar', 'la pregunta la espera');
select public.responder_si_busco(false);
select pruebas.salir();
select ok(not (select visible from public.candidatos where perfil_id = :'bety'), 'con "ya no" sale de la base');

select * from finish();
rollback;
