-- Parte C · avisos de entrevista (NT-05, NT-06, D-142).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(31);
delete from public.entrevistas;
delete from public.correo_outbox;
delete from public.avisos;
-- Lo pendiente de una persona, en orden: "para:momento".
create function pruebas.correos(p_quien uuid) returns text language sql security definer as $$
  select coalesce(string_agg((datos ->> 'para') || ':' || (datos ->> 'momento'), ',' order by creado_en, id), '')
    from public.correo_outbox where perfil_id = p_quien and tipo = 'entrevista' and estado = 'pendiente'
$$;

select ok((select relrowsecurity from pg_class where oid = 'public.entrevista_recordatorios'::regclass)
      and not has_table_privilege('authenticated', 'public.entrevista_recordatorios', 'select, insert, update, delete')
      and not has_table_privilege('service_role', 'public.entrevista_recordatorios', 'select, insert, update, delete'), 'nadie toca la tabla');
select ok(not has_function_privilege('authenticated', 'public.recordar_entrevistas()', 'execute')
      and not has_function_privilege('anon', 'public.recordar_entrevistas()', 'execute')
      and has_function_privilege('service_role', 'public.recordar_entrevistas()', 'execute'), 'solo el servidor recuerda');

-- Agendar -------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista'), public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.agendar_entrevista(:'p_ana', 'presencial', now() + interval '3 days', null, null, 'Laura Prueba', 'Trae tu INE') as e \gset
select pruebas.salir();
select is(pruebas.correos(:'ana'), 'candidato:agendada', 'al agendar, le llega a Ana');
select is((select count(*)::int from public.correo_outbox where tipo = 'postulacion_movida' and perfil_id = :'ana' and estado = 'pendiente'), 0, 'y no otro de "pasaste a entrevista"');
select is((select string_agg(tipo, ',') from public.avisos where perfil_id = :'ana' and tipo in ('entrevista', 'postulacion_movida')), 'entrevista', 'también en la app, una vez');
select is((select datos ->> 'domicilio' from public.correo_outbox where tipo = 'entrevista'), 'Calle Uno 1, Nezahualcóyotl, CP 57000', 'lleva el domicilio');
select is((select datos ->> 'quien_recibe' || '/' || (datos ->> 'indicaciones') || '/' || (datos ->> 'confirmada') from public.correo_outbox where tipo = 'entrevista'),
  'Laura Prueba/Trae tu INE/false', 'quién recibe, indicaciones y que falta confirmar');
select is(public.recordar_entrevistas(), 0, 'a 3 días no se recuerda');

-- Responder y cambiar -------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select public.responder_entrevista(:'e', 'confirmada');
select pruebas.salir();
select is(pruebas.correos(:'ana'), 'candidato:agendada', 'confirmar no le manda nada a ella');
select pruebas.entrar_como(:'encargada', 'empresa');
select public.reprogramar_entrevista(:'e', now() + interval '4 days');
select pruebas.salir();
select is(pruebas.correos(:'ana'), 'candidato:cambiada', 'el cambio sustituye al que no había salido');
select is((select (datos ->> 'cambios')::int from public.correo_outbox where tipo = 'entrevista' and estado = 'pendiente'), 1, 'con su número de cambio');
select is((select count(*)::int from public.avisos where perfil_id = :'ana' and tipo = 'entrevista'), 1, 'en la app, solo lo último');

-- Recordar ------------------------------------------------------------------------------------------
delete from public.correo_outbox;
alter table public.entrevistas disable trigger avisar_entrevista;
update public.entrevistas set inicia_en = now() + interval '23 hours' where id = :'e';
alter table public.entrevistas enable trigger avisar_entrevista;
update public.sucursales set estado_seguridad = 'pausada' where id = :neza;
select is(public.recordar_entrevistas(), 0, 'con la sucursal en pausa no se recuerda');
update public.sucursales set estado_seguridad = 'normal' where id = :neza;
update public.entrevistas set estado = 'cambio_pedido' where id = :'e';
select is(public.recordar_entrevistas(), 0, 'si pidió otro horario, tampoco');
update public.entrevistas set estado = 'confirmada' where id = :'e';
select is(public.recordar_entrevistas(), 1, 'un día antes, sí');
select is(pruebas.correos(:'ana'), 'candidato:recordatorio', 'a Ana');
select is(pruebas.correos(:'encargada'), 'empresa:recordatorio', 'y a quien la agendó');
select is(pruebas.correos(:'duena') || pruebas.correos(:'reclutador'), '', 'a nadie más');
select is(public.recordar_entrevistas(), 0, 'una sola vez');

delete from public.correo_outbox;
delete from public.entrevista_recordatorios;
delete from public.miembro_sucursales where perfil_id = :'encargada';
select is(public.recordar_entrevistas(), 1, 'sin quien la agendó en la sucursal');
select is(pruebas.correos(:'encargada') || '/' || pruebas.correos(:'duena'), '/empresa:recordatorio', 'le toca a la dueña');
insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id) values (:org, :'encargada', :neza), (:org, :'reclutador', :neza);
delete from public.correo_outbox;
delete from public.entrevista_recordatorios;
update public.entrevistas set creada_por = null where id = :'e';
select is(public.recordar_entrevistas(), 1, 'sin saber quién la agendó');
select is(pruebas.correos(:'encargada') || '/' || pruebas.correos(:'reclutador') || '/' || pruebas.correos(:'duena'),
  'empresa:recordatorio/empresa:recordatorio/', 'les toca a quienes atienden la sucursal');

-- Cancelar ------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.terminar_entrevista(:'e', 'cancelada');
select pruebas.salir();
select is(pruebas.correos(:'ana'), 'candidato:cancelada', 'si la empresa cancela, Ana se entera');
select is(pruebas.correos(:'encargada'), '', 'y el recordatorio de la empresa ya no sale');

-- Con menos de un día, el aviso ya es el recordatorio.
delete from public.correo_outbox;
select pruebas.entrar_como(:'encargada', 'empresa');
select public.agendar_entrevista(:'p_ana', 'llamada', now() + interval '20 hours') as e2 \gset
select pruebas.salir();
select is(pruebas.correos(:'ana'), 'candidato:agendada', 'agendada para mañana');
select is((select datos -> 'domicilio' from public.correo_outbox where tipo = 'entrevista'), 'null'::jsonb, 'una llamada no lleva domicilio');
select is(public.recordar_entrevistas(), 0, 'no se recuerda enseguida');
select pruebas.entrar_como(:'ana', 'candidato');
select public.cambiar_estado_postulacion(:'p_ana', 'retirada');
select pruebas.salir();
select is((select estado from public.entrevistas where id = :'e2'), 'cancelada', 'al retirarse se cancela');
select is(pruebas.correos(:'ana'), '', 'y no se le avisa lo que ella hizo');
select is((select count(*)::int from public.avisos where referencia = 'entrevista:' || :'e2'), 0, 'ni queda en la app');
select * from finish();
rollback;
