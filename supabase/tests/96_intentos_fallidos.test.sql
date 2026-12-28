-- Parte C · intentos de entrar que fallaron (RNF-53, D-173).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(16);
delete from public.errores_app where true;
update public.tareas_programadas set ultima_vez = now(), avisado_en = null;
delete from public.correo_outbox where true;
delete from public.intentos_fallidos where true;
delete from public.config where clave like 'seguridad.%';

create function pruebas.intentos_avisados(p_id uuid) returns text language plpgsql as $$
declare r text;
begin
  select string_agg((select string_agg((i ->> 'tipo') || ' ' || (i ->> 'cuantos'), ', ')
                       from jsonb_array_elements(c.datos -> 'intentos') i), ' | ') into r
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'falla_servidor';
  delete from public.correo_outbox where tipo = 'falla_servidor';
  return coalesce(r, '');
end;
$$;

set local role service_role;
select public.anotar_intento_fallido('contrasena') from generate_series(1, 99);
select public.anotar_intento_fallido('segundo_factor') from generate_series(1, 9);
select throws_ok($$ select public.anotar_intento_fallido('otro') $$, '23514', null, 'solo los tipos conocidos');
select is(public.avisar_fallas(), 0, 'debajo del tope no se avisa');
reset role;
select is((select count(*)::int from public.intentos_fallidos), 2, 'un renglón por hora y tipo');

set local role service_role;
select public.anotar_intento_fallido('contrasena');
select is(public.avisar_fallas(), 1, 'al llegar a 100 en una hora, sí');
reset role;
select is(pruebas.intentos_avisados(:'admin'), 'contrasena 100', 'dice de qué y cuántos');
set local role service_role;
select public.anotar_intento_fallido('contrasena');
select is(public.avisar_fallas(), 0, 'no se repite el mismo día');
select public.anotar_intento_fallido('segundo_factor');
select is(public.avisar_fallas(), 1, 'el segundo factor avisa desde 10, aunque ya se avisara lo otro');
reset role;
select is(pruebas.intentos_avisados(:'admin'), 'segundo_factor 10', 'y va solo');

-- Al otro día
update public.intentos_fallidos set avisado_en = now() - interval '25 hours', hora = hora - interval '25 hours';
set local role service_role;
select is(public.avisar_fallas(), 0, 'lo de ayer ya no se avisa');
select public.anotar_intento_fallido('codigo') from generate_series(1, 5);
reset role;
insert into public.config (clave, valor) values ('seguridad.intentos_por_hora', '5');
set local role service_role;
select is(public.avisar_fallas(), 1, 'el tope se puede cambiar');
reset role;
select is(pruebas.intentos_avisados(:'admin'), 'codigo 5', 'y vuelve a avisar');

-- En el panel
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.salud_admin() as s \gset
select is(:'s'::jsonb -> 'intentos',
          '[{"tipo":"contrasena","dia":0,"semana":101},{"tipo":"codigo","dia":5,"semana":5},{"tipo":"segundo_factor","dia":0,"semana":10}]'::jsonb,
          'el panel separa el día y la semana');
select ok(:'s'::jsonb ? 'errores_servidor' and :'s'::jsonb ? 'correos', 'y lo demás sigue ahí');
select throws_ok($$ select public.anotar_intento_fallido('codigo') $$, '42501', null, 'nadie los anota desde una sesión');
select throws_ok($$ select * from public.intentos_fallidos $$, '42501', null, 'ni lee la tabla directo');
select pruebas.salir();

update public.intentos_fallidos set hora = now() - interval '31 days';
set local role service_role;
select public.anotar_intento_fallido('codigo');
reset role;
select is((select count(*)::int from public.intentos_fallidos), 1, 'a los 30 días se borran');
select * from finish();
rollback;
