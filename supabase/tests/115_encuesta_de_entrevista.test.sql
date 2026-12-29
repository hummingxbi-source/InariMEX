-- Parte A · la encuesta después de la entrevista (RF-101, D-193).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(52);

create function pruebas.contestar(p uuid, hizo text, acordo boolean default null, anuncio text default null,
  respeto text default null, dinero boolean default null, seguro boolean default null) returns text language sql as $$
  select pruebas.pista(format('select public.contestar_encuesta(%L, %L, %L, %L, %L, %L, %L)', p, hizo, acordo, anuncio, respeto, dinero, seguro)) $$;
create function pruebas.pendiente(p uuid default null) returns text language sql as $$
  select string_agg(cual, ',') from public.mis_encuestas(p) $$;
grant execute on function pruebas.contestar, pruebas.pendiente to authenticated;

---------------------------------------------------------------------------------------------------
-- Permisos
---------------------------------------------------------------------------------------------------
select ok(not has_table_privilege(r, 'public.encuestas_entrevista', 'select, insert, update, delete'), r || ' no toca la tabla')
  from unnest(array['anon', 'authenticated', 'service_role']) r;
select ok(not has_function_privilege('anon', f, 'execute'), 'el visitante no llama a ' || f)
  from unnest(array['public.mis_encuestas(uuid)', 'public.contestar_encuesta(uuid, text, boolean, text, text, boolean, boolean)',
    'public.contestar_si_respondieron(uuid, boolean)', 'public.ver_resultados_de_encuesta()']) f;
select ok(not has_function_privilege('authenticated', f, 'execute'), 'nadie con sesión llama a ' || f)
  from unnest(array['privado.resultados_de_encuesta()', 'privado.entrevista_por_evaluar(uuid)',
    'privado.reportar_por_encuesta(uuid, boolean, boolean, boolean, date)']) f;

---------------------------------------------------------------------------------------------------
-- Cuándo le toca
---------------------------------------------------------------------------------------------------
insert into public.entrevistas (postulacion_id, organizacion_id, sucursal_id, numero, modalidad, inicia_en, estado)
values (:'p_ana', :org, :neza, 1, 'presencial', now() - interval '23 hours', 'confirmada') returning id as e_ana \gset

select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pendiente(), null, 'antes de un día no se pregunta');
select is(pruebas.contestar(:'p_ana', 'no_fui'), 'no_disponible', 'ni se puede contestar');
select pruebas.salir();

update public.entrevistas set inicia_en = now() - interval '25 hours' where id = :'e_ana';
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pendiente(), 'entrevista', 'un día después, sí');
select results_eq($$ select empresa, titulo from public.mis_encuestas() $$,
  $$ values ('Hospital Jardín Pgtap', 'Enfermera Neza') $$, 'dice de cuál entrevista');
select pruebas.salir();

create function pruebas.con_estado(e uuid, nuevo text, quien uuid) returns text language plpgsql as $$
declare r text;
begin
  update public.entrevistas set estado = nuevo where id = e;
  perform pruebas.entrar_como(quien, 'candidato');
  r := pruebas.pendiente();
  perform pruebas.salir();
  return coalesce(r, 'nada');
end; $$;
select is(pruebas.con_estado(:'e_ana', x, :'ana'), y, 'con la entrevista ' || x || ': ' || y)
  from (values ('propuesta', 'nada'), ('cambio_pedido', 'nada'), ('cancelada', 'nada'), ('realizada', 'entrevista'),
               ('no_se_presento', 'entrevista'), ('confirmada', 'entrevista')) t (x, y);

insert into public.entrevista_pausas (entrevista_id, avisada) values (:'e_ana', true);
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pendiente(), null, 'si estaba en pausa se le dijo que no fuera: no se le pregunta');
select pruebas.salir();
delete from public.entrevista_pausas;

update public.entrevistas set inicia_en = now() - interval '31 days' where id = :'e_ana';
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pendiente(), null, 'después de un mes ya no se pregunta');
select pruebas.salir();
update public.entrevistas set inicia_en = now() - interval '2 days' where id = :'e_ana';

insert into public.config (clave, valor) values ('encuesta.dias_primera', '0');
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pendiente(), null, 'en 0 se apaga');
select pruebas.salir();
delete from public.config where clave = 'encuesta.dias_primera';

---------------------------------------------------------------------------------------------------
-- Quién contesta
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'bety', 'candidato');
select is(pruebas.pendiente(:'p_ana'), null, 'otra candidata no la ve');
select is(pruebas.contestar(:'p_ana', 'si', true, 'si', 'si', false, true), 'no_disponible', 'ni la contesta');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.contestar(:'p_ana', 'si', true, 'si', 'si', false, true), 'sin_permiso', 'la empresa no contesta');
select is(pruebas.pendiente(), null, 'ni ve que hay una encuesta');
select is(pruebas.pista(format('select public.contestar_si_respondieron(%L, true)', :'p_ana')), 'sin_permiso', 'ni la última');
select is(pruebas.pista('select * from public.ver_resultados_de_encuesta()'), 'sin_permiso', 'ni ve los resultados');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Contestar: todo bien
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.contestar(:'p_ana', 'si', true, 'si', 'si', false), 'incompleta', 'si se hizo, van las seis');
select is(pruebas.contestar(:'p_ana', 'no_fui', true), 'incompleta', 'si no se hizo, solo la primera');
select is(pruebas.contestar(:'p_ana', null), 'incompleta', 'la primera siempre');
select is(public.contestar_encuesta(:'p_ana', 'si', true, 'cambio_algo', 'si', false, true), false, 'sin nada grave no hay reporte');
select is(pruebas.pendiente(), null, 'ya no le falta nada');
select is(pruebas.contestar(:'p_ana', 'no_fui'), 'no_disponible', 'se contesta una sola vez');
select is(pruebas.pista(format('select public.contestar_si_respondieron(%L, true)', :'p_ana')), 'no_disponible', 'la última espera a los 15 días');
select pruebas.salir();
select is((select count(*)::int from public.reportes), 0, 'y no se abrió ninguno');

update public.entrevistas set inicia_en = now() - interval '15 days 1 hour' where id = :'e_ana';
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pendiente(:'p_ana'), 'respuesta', 'a los 15 días, una más');
select is(pruebas.pista(format('select public.contestar_si_respondieron(%L, null)', :'p_ana')), 'incompleta', 'que lleva respuesta');
select is(pruebas.pista(format('select public.contestar_si_respondieron(%L, false)', :'p_ana')), 'bien', 'la contesta');
select is(pruebas.pista(format('select public.contestar_si_respondieron(%L, true)', :'p_ana')), 'no_disponible', 'y ya no la cambia');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Contestar: algo grave
---------------------------------------------------------------------------------------------------
insert into public.entrevistas (postulacion_id, organizacion_id, sucursal_id, numero, modalidad, inicia_en, estado)
values (:'p_bety', :org, :metepec, 1, 'presencial', now() - interval '3 days', 'confirmada');
select pruebas.entrar_como(:'bety', 'candidato');
select is(public.contestar_encuesta(:'p_bety', 'si', false, 'no', 'no', true, false), true, 'algo grave le llega al administrador');
select pruebas.salir();
select results_eq(
  $$ select motivo, nivel, estado, reporta_id, vacante_id, sucursal_id, ocurrio_en from public.reportes $$,
  format($$ values ('encuesta_dinero', 'peligro', 'abierto', %L::uuid, %L::uuid, %L::uuid, ((now() - interval '3 days') at time zone 'America/Mexico_City')::date) $$, :'bety', :v_metepec, :metepec),
  'un solo reporte, con el motivo más grave');
select matches((select relato from public.reportes), 'dinero.*seguridad.*medio acordado', 'y cuenta las tres cosas');
select is((select count(*)::int from privado.pendientes_admin() where tipo = 'reporte_peligro'), 1, 'sale en los pendientes del panel');
select is((select count(*)::int from public.organizaciones where estado_seguridad <> 'normal'), 0, 'no pausa a nadie');

-- Ya había reportado a mano esa vacante.
delete from public.encuestas_entrevista where postulacion_id = :'p_ana';
update public.entrevistas set inicia_en = now() - interval '2 days' where id = :'e_ana';
select pruebas.entrar_como(:'ana', 'candidato');
select public.reportar('vacante', :v_neza, 'mal_trato', 'Lo que conté a mano');
select is(public.contestar_encuesta(:'p_ana', 'si', true, 'si', 'si', false, false), true, 'con un reporte abierto también avisa');
select ok((public.opciones_de_reporte('vacante', :v_neza) -> 'motivos')::text not like '%encuesta_%', 'esos motivos no se eligen a mano');
select pruebas.salir();
select results_eq(
  format('select motivo, nivel, relato like %L and relato like %L from public.reportes where reporta_id = %L', 'Lo que conté a mano%', '%No sentí seguridad%', :'ana'),
  $$ values ('mal_trato', 'peligro', true) $$, 'se suma al que ya tenía y sube de nivel');

---------------------------------------------------------------------------------------------------
-- Resultados
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin');
select is(pruebas.pista('select * from public.ver_resultados_de_encuesta()'), 'sin_permiso', 'el administrador necesita su segundo factor');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select results_eq(
  $$ select respuestas, se_hicieron, como_se_acordo, como_se_anuncio, con_respeto, pidieron_dinero, sintieron_seguridad, contestaron_ultima
       from public.ver_resultados_de_encuesta() where empresa = 'Hospital Jardín Pgtap' $$,
  $$ values (2, 2, 1, 1, 1, 1, 0, 0) $$, 've las cantidades por empresa');
select pruebas.salir();
update public.encuestas_entrevista set contestada_en = now() - interval '13 months' where postulacion_id = :'p_ana';
select is((select respuestas from privado.resultados_de_encuesta() where organizacion_id = :org), 1, 'solo de los últimos 12 meses');

select * from finish();
rollback;
