-- Parte C · avisar a la empresa lo que el candidato responde a la entrevista (NT-42, D-147).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(20);
delete from public.entrevistas;
delete from public.correo_outbox;
delete from public.avisos;
-- Lo pendiente de una persona, en orden.
create function pruebas.correos(p_quien uuid) returns text language sql security definer as $$
  select coalesce(string_agg(datos ->> 'momento', ',' order by creado_en, id), '')
    from public.correo_outbox where perfil_id = p_quien and tipo = 'entrevista' and estado = 'pendiente'
$$;
create function pruebas.responder(p_quien uuid, p_id uuid, p_respuesta text, p_nota text default null) returns text language plpgsql as $$
declare r text;
begin
  perform pruebas.entrar_como(p_quien, 'candidato');
  r := pruebas.pista(format('select public.responder_entrevista(%L, %L, %L)', p_id, p_respuesta, p_nota));
  perform pruebas.salir();
  return r;
end;
$$;

select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista'), public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.agendar_entrevista(:'p_ana', 'presencial', now() + interval '3 days') as e \gset
select pruebas.salir();
select is(pruebas.correos(:'encargada'), '', 'a quien la agenda no se le avisa de lo que hizo');

-- Responder -----------------------------------------------------------------------------------------
select is(pruebas.responder(:'ana', :'e', 'confirmada'), 'bien', 'Ana confirma');
select is(pruebas.correos(:'encargada'), 'confirmo', 'le llega a quien la agendó');
select is(pruebas.correos(:'duena') || pruebas.correos(:'reclutador') || pruebas.correos(:'ajena'), '', 'a nadie más');
select is(pruebas.correos(:'ana'), 'agendada', 'a Ana no le cambia nada');
select is((select count(*)::int from public.avisos where perfil_id = :'encargada' and tipo = 'entrevista'), 1, 'también en la app');

select is(pruebas.responder(:'ana', :'e', 'cambio_pedido', 'Salgo a las cinco'), 'bien', 'pide otra hora');
select is(pruebas.correos(:'encargada'), 'pidio_cambio', 'sustituye a la confirmación que no había salido');
select ok(not exists (select 1 from public.correo_outbox where datos::text like '%Salgo a las cinco%' or (perfil_id = :'encargada' and datos::text ilike '%ana%prueba%')),
  'sin lo que escribió ni su nombre');
select is(pruebas.responder(:'ana', :'e', 'cambio_pedido', 'Mejor a las seis'), 'bien', 'lo pide otra vez');
select is(pruebas.correos(:'encargada'), 'pidio_cambio', 'un solo correo');

-- La empresa la mueve: lo que respondió antes ya no vale.
select pruebas.entrar_como(:'encargada', 'empresa');
select public.reprogramar_entrevista(:'e', now() + interval '4 days');
select pruebas.salir();
select is(pruebas.correos(:'encargada'), '', 'al cambiar la hora se quita el aviso pendiente');

-- Cancelar ------------------------------------------------------------------------------------------
select is(pruebas.responder(:'ana', :'e', 'cancelada'), 'bien', 'Ana cancela');
select is(pruebas.correos(:'encargada'), 'cancelo', 'le avisa a la empresa');
delete from public.correo_outbox;
alter table public.entrevistas disable trigger user;
update public.entrevistas set estado = 'propuesta' where id = :'e';
alter table public.entrevistas enable trigger user;
select pruebas.entrar_como(:'ana', 'candidato');
select public.cambiar_estado_postulacion(:'p_ana', 'retirada');
select pruebas.salir();
select is(pruebas.correos(:'encargada'), 'cancelo', 'si se retira de la vacante, también');

-- Ya pasó, y quién la atiende -----------------------------------------------------------------------
delete from public.correo_outbox;
alter table public.entrevistas disable trigger user;
update public.entrevistas set estado = 'confirmada', inicia_en = now() - interval '1 hour' where id = :'e';
alter table public.entrevistas enable trigger user;
delete from public.miembro_sucursales where perfil_id = :'encargada';
select is(pruebas.responder(:'ana', :'e', 'cambio_pedido'), 'bien', 'no llegó y pide otra hora');
select is(pruebas.correos(:'encargada') || '/' || pruebas.correos(:'duena'), '/pidio_cambio', 'sin quien la agendó, le toca a la dueña');
delete from public.correo_outbox;
select is(pruebas.responder(:'ana', :'e', 'cancelada'), 'bien', 'cancela una que ya pasó');
select is((select count(*)::int from public.correo_outbox), 0, 'y no se avisa');
select ok(not has_function_privilege('authenticated', 'privado.equipo_de_entrevista(uuid)', 'execute'), 'nadie pregunta quién la atiende');
select * from finish();
rollback;
