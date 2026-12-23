begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(26);
\set nueva '''f0000000-0000-4000-8000-000000000003'''
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
values (:nueva, 'Empresa Nueva Pgtap', 'pyme', 'salud', 'Toluca', 'en_revision');
insert into public.miembros (organizacion_id, perfil_id, rol, celular) values (:nueva, :'nuevo', 'dueno', '5500000009');
delete from public.correo_outbox;
insert into public.invitaciones_equipo (organizacion_id, correo, rol) values (:nueva, 'dos@pgtap.test', 'dueno');
select is((select count(*)::int from public.correo_outbox), 0,
  'una empresa sin verificar no manda correos a extraños');

-- Nadie la toca desde la app ----------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select throws_ok('select * from public.correo_outbox', '42501', null, 'ni el administrador lee la cola');
select throws_ok('select * from public.tomar_correos(1)', '42501', null, 'ni toma correos');
select throws_ok(
  $$ select privado.encolar_correo('invitacion_equipo', null, 'x@pgtap.test', '{}') $$,
  '42501', null, 'ni encola a mano'
);

-- NT-32 --------------------------------------------------------------------------------------------
select public.resolver_verificacion('organizacion', :nueva, 'correccion_pedida', 'Falta el número exterior');
select pruebas.salir();
update public.organizaciones set estado_verificacion = 'en_revision' where id = :nueva;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.anotar_verificacion(:nueva, 'llamada', 'aprobada', 'Nota interna');
select public.resolver_verificacion('organizacion', :nueva, 'aprobada', 'Nota al aprobar');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox), 2, 'un correo por decisión; la llamada no avisa');
select ok((select bool_and(perfil_id = :'nuevo' and correo is null) from public.correo_outbox),
  'va a quien es dueño, sin copiar su correo');
select is(
  (select datos from public.correo_outbox where datos ->> 'resultado' = 'correccion_pedida'),
  '{"empresa": "Empresa Nueva Pgtap", "que": "empresa", "sucursal": null,
    "resultado": "correccion_pedida", "motivo": "Falta el número exterior"}'::jsonb,
  'lleva el motivo'
);
select is((select datos ->> 'motivo' from public.correo_outbox where datos ->> 'resultado' = 'aprobada'),
  null, 'al aprobar no se manda la nota');
delete from public.correo_outbox;

-- NT-33 --------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');
select public.invitar_equipo('Nueva@pgtap.test', 'reclutador', :neza) as inv \gset
select pruebas.salir();
select results_eq(
  $$ select correo, datos ->> 'rol', datos ->> 'sucursal' from public.correo_outbox $$,
  $$ values ('nueva@pgtap.test', 'reclutador', 'Neza') $$, 'la invitación encola su correo'
);
select pruebas.entrar_como(:'duena', 'empresa');
select public.cancelar_invitacion_equipo(:'inv');
select pruebas.salir();
select is((select estado from public.correo_outbox), 'cancelado', 'si se cancela antes de salir, no sale');

insert into public.invitaciones_equipo (organizacion_id, sucursal_id, correo, rol)
select :org, :neza, 'nueva@pgtap.test', 'reclutador' from generate_series(1, 5);
select is((select count(*)::int from public.correo_outbox where correo = 'nueva@pgtap.test'), 3,
  'máximo 3 al día a la misma dirección');
-- De una en una, como llegan: el tope cuenta las que ya existen.
select set_config('pruebas.org', :org, true), set_config('pruebas.neza', :neza, true);
do $$
begin
  for n in 1..30 loop
    insert into public.invitaciones_equipo (organizacion_id, sucursal_id, correo, rol)
    values (current_setting('pruebas.org')::uuid, current_setting('pruebas.neza')::uuid,
      'p' || n || '@pgtap.test', 'reclutador');
  end loop;
end $$;
select is((select count(*)::int from public.correo_outbox where correo like 'p%@pgtap.test'), 14,
  'y 20 invitaciones con correo al día por empresa');
delete from public.correo_outbox;

-- NT-34 --------------------------------------------------------------------------------------------
insert into public.solicitudes_acceso (organizacion_id, perfil_id) values (:org, :'nuevo');
select results_eq(
  $$ select extract(day from enviar_desde - now())::int, (datos ->> 'recordatorio')::boolean
       from public.correo_outbox order by enviar_desde $$,
  $$ values (0, false), (1, true), (3, true) $$, 'aviso al momento y recordatorios al día 1 y 3'
);
set local role service_role;
select is((select count(*)::int from public.tomar_correos(20)), 1, 'los recordatorios esperan su día');
reset role;
update public.solicitudes_acceso set estado = 'rechazada', resuelta_en = now() where perfil_id = :'nuevo';
select is((select count(*)::int from public.correo_outbox where estado = 'cancelado'), 2,
  'al resolverla ya no se recuerda');
delete from public.correo_outbox;

-- Envío y reintentos ------------------------------------------------------------------------------
select privado.encolar_correo('acceso_solicitado', :'duena', null, '{}');
select id as c from public.correo_outbox \gset
set local role service_role;
select is((select correo from public.tomar_correos(20)), 'fase0-duena@pgtap.test', 'busca el correo de la cuenta');
select is((select count(*)::int from public.tomar_correos(20)), 0, 'no se toma dos veces');
select public.correo_fallido(:'c', 'http_500', false);
reset role;
select results_eq(
  'select estado, intentos::int, ultimo_error, enviar_desde - now() from public.correo_outbox',
  $$ values ('pendiente', 1, 'http_500', interval '1 minute') $$, 'un fallo pasajero espera y reintenta'
);
update public.correo_outbox set intentos = 5, enviar_desde = now();
set local role service_role;
select count(*) from public.tomar_correos(20) \gset nada_
select public.correo_fallido(:'c', 'http_500', false);
reset role;
select is((select estado from public.correo_outbox), 'fallido', 'al sexto intento se rinde');

update public.correo_outbox set estado = 'enviando', intentos = 6, terminado_en = null, enviar_desde = now();
set local role service_role;
select is((select count(*)::int from public.tomar_correos(20)), 0, 'si se cayó en el último intento, no hay séptimo');
reset role;
select is((select estado from public.correo_outbox), 'fallido', 'y queda como fallido');

update public.correo_outbox set estado = 'pendiente', intentos = 0, terminado_en = null,
  enviar_desde = now() - interval '4 days';
set local role service_role;
select is((select count(*)::int from public.tomar_correos(20)), 0, 'un aviso de hace días ya no sale');
reset role;

update public.correo_outbox set estado = 'enviando', terminado_en = null;
set local role service_role;
select public.correo_enviado(:'c', 'prov-1');
select public.correo_fallido(:'c', 'tarde', true);
reset role;
select is((select estado || ' ' || proveedor_id from public.correo_outbox), 'enviado prov-1',
  'lo enviado ya no cambia');
update public.correo_outbox set terminado_en = now() - interval '31 days';
set local role service_role;
select count(*) from public.tomar_correos(20) \gset nada_
reset role;
select is((select count(*)::int from public.correo_outbox), 0, 'a los 30 días se borra');

select privado.encolar_correo('acceso_solicitado', :'nuevo', null, '{}');
delete from auth.users where id = :'nuevo';
select is((select count(*)::int from public.correo_outbox), 0, 'borrar la cuenta borra sus avisos');
select throws_ok(
  $$ insert into public.correo_outbox (tipo) values ('acceso_solicitado') $$, '23514', null,
  'todo correo tiene un destino'
);

select * from finish();
rollback;
