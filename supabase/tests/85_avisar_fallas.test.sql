-- Parte C · correo a los administradores cuando el servidor falla (RNF-53, D-151).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(12);
delete from public.errores_app where true;
update public.tareas_programadas set ultima_vez = now(), avisado_en = null;
delete from public.correo_outbox where true;

create function pruebas.fallas_avisadas(p_id uuid) returns text language plpgsql as $$
declare r text;
begin
  select string_agg((select string_agg(f ->> 'donde', ',') from jsonb_array_elements(c.datos -> 'fallas') f)
                    || ' de ' || (c.datos ->> 'total'), ' | ') into r
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'falla_servidor';
  delete from public.correo_outbox where tipo = 'falla_servidor';
  return coalesce(r, '');
end;
$$;

set local role service_role;
select public.anotar_error_servidor('/empresa', 'falla') from generate_series(1, 2);
select public.anotar_medicion('navegador', '[]', 'inventado') from generate_series(1, 9);
select is(public.avisar_fallas(), 0, 'dos veces todavía no, y lo del navegador nunca');
select public.anotar_error_servidor('/empresa', 'falla');
select is(public.avisar_fallas(), 1, 'a la tercera, sí');
reset role;
select is(pruebas.fallas_avisadas(:'admin'), '/empresa de 1', 'dice dónde');

set local role service_role;
select public.anotar_error_servidor('/empresa', 'falla');
select is(public.avisar_fallas(), 0, 'la misma no se avisa otra vez');
select public.anotar_error_servidor('tarea limpieza', 'tarea_fallo');
select is(public.avisar_fallas(), 1, 'una tarea programada se avisa desde la primera');
reset role;
select is(pruebas.fallas_avisadas(:'admin'), 'tarea limpieza de 1', 'y va sola');

update public.errores_app set avisado_en = now() - interval '8 days';
update public.errores_app set ultima_vez = now() - interval '2 days' where ruta = 'tarea limpieza';
set local role service_role;
select is(public.avisar_fallas(), 1, 'si sigue a los 7 días se recuerda; si ya no pasa, no');
reset role;
select is((select count(*)::int from public.avisos where perfil_id = :'admin'), 0, 'solo por correo');

-- Apagarlo y el enlace de baja
update public.correo_outbox set enviar_desde = now() - interval '1 minute';
select privado.encolar_correo('pendientes_admin', :'admin', null, '{}');
set local role service_role;
select is((select count(*)::int from public.tomar_correos(50) where tipo in ('falla_servidor', 'pendientes_admin')
             and baja is null), 0, 'los dos correos llevan su enlace para apagarlos');
reset role;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.guardar_preferencia_avisos('administracion', 'nunca');
select throws_ok('select public.avisar_fallas()', '42501', null, 'desde una sesión no se puede llamar');
select pruebas.salir();
delete from public.correo_outbox where true;
update public.errores_app set avisado_en = null, ultima_vez = now();
set local role service_role;
select is(public.avisar_fallas(), 2, 'aunque alguien lo apague, se marcan');
reset role;
select is(pruebas.fallas_avisadas(:'admin'), '', 'pero a quien lo apagó no le llega');
select * from finish();
rollback;
