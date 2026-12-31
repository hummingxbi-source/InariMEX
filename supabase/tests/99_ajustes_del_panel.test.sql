-- Parte C · ajustes desde el panel (RF-55, D-179).
begin;
\ir _apoyo.psql
select plan(19);
delete from public.config where clave in (select clave from privado.ajustes_del_panel());

select pruebas.crear_usuario('ajustes-emp@pgtap.test', 'empresa') as emp \gset
select pruebas.crear_usuario('ajustes-admin@pgtap.test', 'admin') as admin \gset

-- El valor inicial de la lista es el mismo que usa cada función.
select is_empty($$
  select a.clave, u.usado
    from privado.ajustes_del_panel() a
    left join (
      select m[1] as clave, m[2]::numeric as usado
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace and n.nspname in ('public', 'privado'),
        regexp_matches(p.prosrc, 'ajuste_numero\(''([^'']+)'', ([0-9.]+)\)', 'g') m
    ) u on u.clave = a.clave
   where u.usado is distinct from a.inicial
$$, 'cada ajuste existe en el código y empieza en el mismo número');
select is_empty(
  'select 1 from privado.ajustes_del_panel() where inicial not between minimo and maximo',
  'el valor inicial cabe en su rango');

-- Quién ------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'emp', 'empresa', 'aal2');
select throws_ok('select * from public.ajustes_del_panel()', '42501', null, 'una empresa no los ve');
select throws_ok($$ select public.poner_ajustes('{"reportes.por_dia": 50}') $$, '42501', null, 'ni los cambia');
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select throws_ok($$ select public.poner_ajustes('{"reportes.por_dia": 50}') $$, '42501', null, 'un admin sin segundo factor tampoco');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select valor from public.ajustes_del_panel() where clave = 'reportes.por_dia'), 10::numeric, 'empieza en su valor inicial');

-- Guardar ----------------------------------------------------------------------------------------------
select lives_ok($$ select public.poner_ajustes('{"reportes.por_dia": 12, "talento.cv_en_la_prueba": 10, "vacantes.salario_minimo_mensual": 11000.5}') $$, 'cambia varios');
select results_eq(
  $$ select clave, valor from public.ajustes_del_panel() where clave in ('reportes.por_dia', 'vacantes.salario_minimo_mensual') order by 1 $$,
  $$ values ('reportes.por_dia', 12::numeric), ('vacantes.salario_minimo_mensual', 11000.5) $$, 'quedan guardados');
select is((select count(*)::int from public.config where clave = 'talento.cv_en_la_prueba'), 0, 'el que no cambió no se toca');
select is((select actualizado_por from public.config where clave = 'reportes.por_dia'), :'admin'::uuid, 'dice quién lo cambió');
select lives_ok($$ select public.poner_ajustes('{"reportes.por_dia": 15}') $$, 'se vuelve a cambiar');

select throws_ok($$ select public.poner_ajustes('{"reportes.por_dia": 20, "talento.cv_en_la_prueba": 101}') $$, '23514', null, 'arriba del máximo no');
select is((select valor from public.ajustes_del_panel() where clave = 'reportes.por_dia'), 15::numeric, 'y no guarda los demás a medias');
select throws_ok($$ select public.poner_ajustes('{"reportes.por_dia": 10.5}') $$, '23514', null, 'sin decimales donde no van');
select throws_ok($$ select public.poner_ajustes('{"reportes.por_dia": "12"}') $$, '23514', null, 'un texto no');
select throws_ok($$ select public.poner_ajustes('{"limpieza.dias_video": 1}') $$, '23514', null, 'los plazos de borrado no se cambian por aquí');
select throws_ok($$ select public.poner_ajustes('{"vacantes.dias_recordar_sin_atender": 14}') $$, '23514', 'La pausa va después del recordatorio', 'la pausa va después del recordatorio');
select lives_ok($$ select public.poner_ajustes('{"vacantes.dias_recordar_sin_atender": 14, "vacantes.dias_pausar_sin_atender": 20}') $$, 'los dos juntos sí');

-- Bitácora ---------------------------------------------------------------------------------------------
select pruebas.salir();
select results_eq(
  $$ select accion, detalle from public.auditoria where recurso_id = 'reportes.por_dia' and actor_id = (select id from auth.users where email = 'ajustes-admin@pgtap.test') order by id $$,
  $$ values ('config.editar', '{"de": 10, "a": 12}'::jsonb), ('config.editar', '{"de": 12, "a": 15}'::jsonb) $$,
  'la bitácora dice de cuánto a cuánto, una vez por cambio');

select * from finish();
rollback;
