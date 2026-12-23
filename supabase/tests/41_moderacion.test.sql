-- Parte C · vacantes en revisión y cambios (RF-82, D-091).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(21);

\set grande '''f2000000-0000-4000-8000-000000000050'''
select public.avisar_administradores();
delete from public.correo_outbox where true;

create function pruebas.version(p_id uuid) returns timestamptz language sql security definer as $$
  select actualizado_en from public.vacantes where id = p_id
$$;
create function pruebas.avisos_de_revision() returns text language plpgsql security definer as $$
declare r text;
begin
  select coalesce(string_agg(split_part(u.email, '@', 1) || ':' || (c.datos ->> 'que') || ':' || (c.datos ->> 'aprobada')
           || coalesce(':' || (c.datos ->> 'motivo'), ''), ',' order by u.email), '') into r
    from public.correo_outbox c join auth.users u on u.id = c.perfil_id where c.tipo = 'revision_resuelta';
  delete from public.correo_outbox where tipo = 'revision_resuelta';
  return r;
end;
$$;

select pruebas.entrar_como(:'duena', 'empresa');
insert into public.vacantes (id, organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, prestaciones, plazas)
values (:grande, :org, :neza, 'Sesenta plazas', 'salud', repeat('Descripción de prueba. ', 3), 12000, 14000, 'matutino', 'planta', '{de_ley}', 60);
update public.vacantes set estado = 'publicada' where id = :grande;
select is((select estado from public.vacantes where id = :grande), 'en_revision', 'más de 50 plazas espera revisión');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, %L, true) $$, :grande, pruebas.version(:grande))),
  'sin_permiso', 'la empresa no se la aprueba');
select pruebas.salir();
select is(public.avisar_administradores(), 1, 'avisa a los administradores');

select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, now(), true) $$, :grande)), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, now() - interval '1 day', true) $$, :grande)),
  'transicion_invalida', 'no decide sobre una versión que no vio');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, %L, false, ' ') $$, :grande, pruebas.version(:grande))),
  'falta_motivo', 'regresarla pide motivo');
select public.resolver_vacante(:grande, pruebas.version(:grande), false, 'Aclara el horario');
select is((select estado from public.vacantes where id = :grande), 'borrador', 'regresa a borrador');
select pruebas.salir();
select is(pruebas.avisos_de_revision(), 'fase0-duena:vacante:false:Aclara el horario,fase0-encargada:vacante:false:Aclara el horario',
  'avisa a la dueña y a la encargada, con el motivo');
select is((select detalle from public.auditoria where accion = 'vacante.resolver' and recurso_id = :grande), '{"aprobado": false}'::jsonb,
  'queda en la bitácora, sin el motivo');

-- La corrigen y la vuelven a mandar. Mientras tanto pausan la empresa.
select pruebas.entrar_como(:'duena', 'empresa');
update public.vacantes set estado = 'publicada' where id = :grande;
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('organizacion', :org, 'pausada', 'Reporte');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, %L, true) $$, :grande, pruebas.version(:grande))),
  'empresa_no_publica', 'no se publica con la empresa en pausa');
select public.cambiar_seguridad('organizacion', :org, 'normal');
select pruebas.salir();
update public.organizacion_plan set estado = 'vencido' where organizacion_id = :org;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, %L, true) $$, :grande, pruebas.version(:grande))),
  'empresa_no_publica', 'ni sin plan');
select pruebas.salir();
update public.organizacion_plan set estado = 'activo' where organizacion_id = :org;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.resolver_vacante(:grande, pruebas.version(:grande), true);
select is((select estado || ':' || (vence_en > now() + interval '29 days') from public.vacantes where id = :grande), 'publicada:true',
  'aprobada, se publica con sus 30 días');
select is(pruebas.pista(format($$ select public.resolver_vacante(%L, %L, true) $$, :grande, pruebas.version(:grande))),
  'transicion_invalida', 'no se resuelve dos veces');
select pruebas.salir();
select is(pruebas.avisos_de_revision(), 'fase0-duena:vacante:true,fase0-encargada:vacante:true', 'y avisa que ya salió');

-- Cambios a algo ya aprobado --------------------------------------------------------------------------
select public.avisar_administradores();
select pruebas.entrar_como(:'duena', 'empresa');
update public.vacantes set titulo = 'Otro puesto' where id = :v_metepec;
select public.proponer_domicilio(:neza, 'Otra calle 9', 'Nezahualcóyotl', '57100', null, null);
select pruebas.salir();
select is(public.avisar_administradores(), 2, 'los dos cambios llegan a los administradores');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.cambios_por_revisar where organizacion_id = :org and estado = 'pendiente'), 2, 'el administrador los lee');
select public.resolver_cambio((select id from public.cambios_por_revisar where vacante_id = :v_metepec), true);
select pruebas.salir();
select is(pruebas.avisos_de_revision(), 'fase0-duena:cambio_vacante:true', 'el de Metepec no le llega a la encargada de Neza');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.resolver_cambio((select id from public.cambios_por_revisar where sucursal_id = :neza), false, 'No coincide con la constancia');
select pruebas.salir();
select is((select domicilio from public.sucursales where id = :neza), 'Calle Uno 1', 'rechazado, sigue el domicilio anterior');
select is(pruebas.avisos_de_revision(),
  'fase0-duena:cambio_sucursal:false:No coincide con la constancia,fase0-encargada:cambio_sucursal:false:No coincide con la constancia',
  'y se explica por qué');

-- Si cierran la vacante, su cambio ya no espera a nadie.
select pruebas.entrar_como(:'duena', 'empresa');
update public.vacantes set titulo = 'Tercer puesto' where id = :v_metepec;
select pruebas.salir();
select ok(exists (select 1 from privado.pendientes_admin() where empresa = 'Hospital Jardín Pgtap'), 'un cambio espera');
select pruebas.entrar_como(:'duena', 'empresa');
update public.vacantes set estado = 'cerrada' where id = :v_metepec;
select pruebas.salir();
select ok(not exists (select 1 from privado.pendientes_admin() where empresa = 'Hospital Jardín Pgtap'), 'cerrada la vacante, ya no');

select * from finish();
rollback;
