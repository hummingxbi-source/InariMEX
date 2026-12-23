-- Parte C · borrar mi cuenta (D-084).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(19);

select ok(not has_function_privilege('anon', 'public.borrar_mi_cuenta()', 'execute'), 'el visitante no la llama');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'sin_permiso', 'un administrador no se borra por aquí');
select pruebas.salir();

-- Candidata con foto, postulación movida por la empresa, terna, invitación y correos ----------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select pruebas.salir();
insert into public.headhunting_solicitudes (id, organizacion_id, sucursal_id, puesto, sector, detalles)
values ('f7000000-0000-4000-8000-000000000001', :org, :neza, 'Jefa de piso', 'salud', 'Detalles de prueba de la búsqueda');
insert into public.headhunting_ternas (solicitud_id, posicion, candidato_id, nombre, resumen)
values ('f7000000-0000-4000-8000-000000000001', 1, :'ana', 'Ana Prueba', 'Resumen de Ana');
insert into public.invitaciones_equipo (organizacion_id, correo, rol) values (:org, 'fase0-ana@pgtap.test', 'dueno');
insert into storage.objects (bucket_id, name) values ('fotos-candidatos', :'ana' || '/foto.webp');

select pruebas.entrar_como(:'ana', 'candidato');
select is(public.puedo_borrar_mi_cuenta(), 'si', 'una candidata puede');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'foto_sin_borrar', 'no si su foto sigue guardada');
select pruebas.salir();
select is((select count(*)::int from auth.users where id = :'ana'), 1, 'y no borra nada a medias');

set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'fotos-candidatos' and name = :'ana' || '/foto.webp';
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'bien', 'sin foto, se borra');
select pruebas.salir();

select is((select count(*)::int from auth.users where id = :'ana'), 0, 'ya no hay cuenta');
select is((select count(*)::int from public.candidatos where perfil_id = :'ana')
        + (select count(*)::int from public.candidato_contacto where candidato_id = :'ana')
        + (select count(*)::int from public.experiencias where candidato_id = :'ana')
        + (select count(*)::int from public.postulaciones where candidato_id = :'ana'), 0, 'ni CV, contacto o postulaciones');
select is((select count(*)::int from public.headhunting_ternas where nombre = 'Ana Prueba'), 0, 'ni su nombre en una terna');
select is((select count(*)::int from public.invitaciones_equipo where correo = 'fase0-ana@pgtap.test')
        + (select count(*)::int from public.correo_outbox where correo = 'fase0-ana@pgtap.test' or perfil_id = :'ana'), 0,
  'ni su correo en invitaciones o en la cola');
select results_eq(
  format($$ select actor_id, detalle from public.auditoria where accion = 'cuenta.borrar' and recurso_id = %L $$, :'ana'),
  format($$ values (%L::uuid, '{}'::jsonb) $$, :'ana'), 'queda en la bitácora, sin datos personales'
);
select is((select count(*)::int from public.candidatos where perfil_id = :'bety'), 1, 'nadie más se ve afectado');

-- Empresa -------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');
select is(public.puedo_borrar_mi_cuenta(), 'unico_dueno', 'la única dueña no puede');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'ultimo_dueno', 'aunque llame a la función');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'bien', 'una encargada sí');
select pruebas.salir();
select is((select count(*)::int from public.miembros where organizacion_id = :org), 2, 'y sale del equipo');

update public.miembros set rol = 'dueno' where perfil_id = :'reclutador';
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'bien', 'con otro dueño, la dueña se puede ir');
select pruebas.salir();
select is((select count(*)::int from public.vacantes where organizacion_id = :org), 2, 'y la empresa conserva sus vacantes');

select pruebas.entrar_como(:'nuevo', 'empresa');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'bien', 'quien no registró empresa, también');
select pruebas.salir();

select * from finish();
rollback;
