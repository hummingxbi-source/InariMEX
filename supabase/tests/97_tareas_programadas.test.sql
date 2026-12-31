-- Parte C · tareas programadas que dejan de correr (RNF-20, RNF-53, D-174).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(16);
delete from public.errores_app where true;
delete from public.intentos_fallidos where true;
delete from public.correo_outbox where true;
update public.tareas_programadas set ultima_vez = now(), avisado_en = null;

create function pruebas.detenidas_avisadas(p_id uuid) returns text language plpgsql as $$
declare r text;
begin
  select string_agg((select string_agg(d, ',') from jsonb_array_elements_text(c.datos -> 'detenidas') d), ' | ') into r
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'falla_servidor';
  delete from public.correo_outbox where tipo = 'falla_servidor';
  return coalesce(r, '');
end;
$$;

set local role service_role;
select is(public.avisar_fallas(), 0, 'al corriente no se avisa');
select ok(public.correos_corriendo(), 'y los correos corren');
reset role;

-- Dentro y fuera de su tolerancia
update public.tareas_programadas set ultima_vez = now() - tolerancia;
set local role service_role;
select is(public.avisar_fallas(), 0, 'justo en el límite todavía no');
select ok(public.correos_corriendo(), 'los correos tampoco');
reset role;
update public.tareas_programadas set ultima_vez = now() - tolerancia - interval '1 minute' where nombre in ('correos', 'limpieza');
set local role service_role;
select is(public.avisar_fallas(), 2, 'pasado el límite, sí');
select ok(not public.correos_corriendo(), 'y se nota desde fuera');
select is(public.avisar_fallas(), 0, 'no se repite cada hora');
reset role;
select is(pruebas.detenidas_avisadas(:'admin'), 'correos,limpieza', 'un solo correo dice cuáles');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.salud_admin() as s \gset
select is((select string_agg(t ->> 'nombre', ',') from jsonb_array_elements(:'s'::jsonb -> 'tareas') t where (t ->> 'atrasada')::boolean),
          'correos,limpieza', 'el panel las marca');
select is(jsonb_array_length(:'s'::jsonb -> 'tareas'), 5, 'y enseña las cinco');
select throws_ok($$ select public.anotar_tarea('correos') $$, '42501', null, 'nadie las anota desde una sesión');
select throws_ok($$ select public.correos_corriendo() $$, '42501', null, 'ni pregunta por ellas');
select throws_ok($$ select * from public.tareas_programadas $$, '42501', null, 'ni lee la tabla directo');
select pruebas.salir();

-- Vuelve a correr y se detiene otra vez
set local role service_role;
select public.anotar_tarea('correos');
select ok(public.correos_corriendo(), 'al terminar bien se pone al corriente');
select throws_ok($$ select public.anotar_tarea('otra') $$, 'P0002', null, 'una tarea sin registrar es un error');
reset role;
update public.tareas_programadas set ultima_vez = now() - interval '1 hour' where nombre = 'correos';
set local role service_role;
select is(public.avisar_fallas(), 1, 'otro atraso se avisa de nuevo');
select * from finish();
rollback;
