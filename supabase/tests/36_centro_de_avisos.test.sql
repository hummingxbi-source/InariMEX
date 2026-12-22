-- Parte C · centro de avisos (RF-61, D-085).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(21);

-- Lo que ve quien entró: tipo, estado o cuántos nuevos, del más reciente al más viejo.
create function pruebas.mis_avisos() returns text language sql as $$
  select string_agg(tipo || coalesce(':' || coalesce(datos ->> 'estado', datos #>> '{vacantes,0,nuevos}'), ''), ','
                    order by creado_en desc, tipo) from public.avisos
$$;
grant execute on function pruebas.mis_avisos() to authenticated;

select ok(not has_table_privilege('anon', 'public.avisos', 'select')
      and not has_table_privilege('authenticated', 'public.avisos', 'insert')
      and not has_table_privilege('authenticated', 'public.avisos', 'delete'), 'nadie escribe ni borra avisos a mano');
select ok(not has_column_privilege('authenticated', 'public.avisos', 'datos', 'update')
      and has_column_privilege('authenticated', 'public.avisos', 'leido_en', 'update'), 'solo se marca como leído');

-- Candidata -----------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.mis_avisos(), 'postulacion_enviada', 'Ana ve su comprobante, y nada de los demás');
select public.guardar_preferencia_avisos('postulaciones', 'nunca');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.mis_avisos(), 'postulantes_nuevos:1', 'la encargada ve que llegó alguien');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox where perfil_id = :'ana' and tipo = 'postulacion_movida'), 0,
  'Ana apagó el correo');
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.mis_avisos(), 'postulacion_enviada,postulacion_movida:vista', 'pero el aviso sí está en la app');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.cambiar_estado_postulacion(:'p_ana', 'entrevista');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.mis_avisos(), 'postulacion_enviada,postulacion_movida:entrevista', 'sin leer, queda solo lo último');
update public.avisos set leido_en = now();
select pruebas.salir();
select is((select count(*)::int from public.avisos where leido_en is not null and perfil_id <> :'ana'), 0,
  'marcar los propios no toca los de nadie más');

select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'descartado');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.avisos), 3, 'uno ya leído se conserva');
select is((select count(*)::int from public.avisos where leido_en is null), 1, 'y lo nuevo cuenta como nuevo');
select pruebas.salir();

-- Empresa -------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'bety', 'candidato');
select public.postularme(:v_neza) as p_bety2 \gset
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.mis_avisos(), 'postulantes_nuevos:2', 'la segunda persona se suma al mismo aviso');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(pruebas.mis_avisos(), 'postulantes_nuevos:1', 'el de la otra sucursal solo ve lo suyo');
select pruebas.salir();
select ok((select bool_and(datos::text !~* 'ana|bety') from public.avisos
  where tipo = 'postulantes_nuevos' and perfil_id in (:'encargada', :'reclutador')), 'sin nombres');

-- Una solicitud de acceso: un aviso, no tres, y se va al responderla.
insert into public.solicitudes_acceso (organizacion_id, perfil_id) values (:org, :'nuevo');
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.mis_avisos(), 'acceso_solicitado', 'los recordatorios no se repiten en la app');
select pruebas.salir();
update public.solicitudes_acceso set estado = 'rechazada' where perfil_id = :'nuevo';
select is((select count(*)::int from public.avisos where perfil_id = :'duena'), 0, 'respondida, se quita');

-- Una invitación va a un correo sin cuenta: no hay a quién ponérsela.
insert into public.invitaciones_equipo (organizacion_id, correo, rol) values (:org, 'fase0-otro@pgtap.test', 'dueno');
select is((select count(*)::int from public.avisos where tipo = 'invitacion_equipo'), 0, 'la invitación solo va por correo');

-- Limpieza ------------------------------------------------------------------------------------------
update public.avisos set creado_en = now() - interval '91 days' where perfil_id = :'bety';
select privado.avisar_en_app(:'bety', 'postulacion_enviada', '{}');
select is((select count(*)::int from public.avisos where perfil_id = :'bety'), 1, 'se borran a los 90 días');
select ok((select count(*) > 0 from public.avisos where perfil_id = :'ana'), 'sin tocar los de otras personas');

delete from public.miembros where perfil_id = :'reclutador';
select is((select count(*)::int from public.avisos where perfil_id = :'reclutador'), 0, 'quien sale del equipo ya no los ve');
delete from auth.users where id = :'ana';
select is((select count(*)::int from public.avisos where perfil_id = :'ana'), 0, 'se van con la cuenta');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.avisos), 0, 'un administrador no ve los de los demás');
select pruebas.salir();

select * from finish();
rollback;
