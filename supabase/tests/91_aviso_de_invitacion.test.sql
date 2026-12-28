-- Parte C · aviso de invitación a postularse y las dos preguntas del candidato (NT-08, RF-62, D-158).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(21);

delete from public.correo_outbox;
delete from public.avisos;
create function pruebas.correos_de(p_id uuid) returns text language sql as $$
  select coalesce(string_agg(c.estado || ':' || (c.datos ->> 'titulo'), ',' order by c.datos ->> 'titulo' collate "es-x-icu"), '')
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'invitacion_vacante';
$$;
create function pruebas.campana_de(p_id uuid) returns int language sql as $$
  select count(*)::int from public.avisos a where a.perfil_id = p_id and a.tipo = 'invitacion_vacante';
$$;
update public.candidatos set visible = true where perfil_id in (:'ana', :'bety');

-- La empresa invita ---------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.invitar_candidato(:v_neza, :'bety') as inv \gset
select pruebas.salir();
select is(pruebas.correos_de(:'bety'), 'pendiente:Enfermera Neza', 'le llega el correo');
select is(pruebas.campana_de(:'bety'), 1, 'y un solo aviso en la campana');
select results_eq(
  format($$ select datos ->> 'vacante', datos ->> 'empresa', datos ->> 'municipio' from public.correo_outbox
    where perfil_id = %L $$, :'bety'),
  format($$ values (%L, 'Hospital Jardín Pgtap', 'Nezahualcóyotl') $$, :v_neza),
  'dice qué empresa, qué puesto y dónde');
select ok((select (datos ->> 'vence_en')::timestamptz > now() + interval '13 days' from public.correo_outbox
  where perfil_id = :'bety'), 'y hasta cuándo');
select ok(not has_function_privilege('authenticated', 'privado.avisar_invitacion_a_vacante()', 'execute'),
  'nadie la corre a mano');

-- Contestar cancela lo que no ha salido --------------------------------------------------------------
select pruebas.entrar_como(:'bety', 'candidato');
select public.rechazar_invitacion(:'inv');
select pruebas.salir();
select is(pruebas.correos_de(:'bety'), 'cancelado:Enfermera Neza', 'si contesta antes, ya no sale');
select is(pruebas.campana_de(:'bety'), 0, 'ni queda en la campana');

insert into public.invitaciones (vacante_id, organizacion_id, candidato_id) values (:v_ajena, :otra, :'bety');
select is(pruebas.campana_de(:'bety'), 1, 'otra invitación avisa otra vez');
select pruebas.entrar_como(:'bety', 'candidato');
select public.postularme(:v_ajena);
select pruebas.salir();
select is(pruebas.correos_de(:'bety'), 'cancelado:Enfermera ajena,cancelado:Enfermera Neza', 'postularse también la contesta');

insert into public.invitaciones (vacante_id, organizacion_id, candidato_id) values (:v_metepec, :org, :'ana');
delete from public.invitaciones where candidato_id = :'ana';
select is(pruebas.correos_de(:'ana'), 'cancelado:Enfermera Metepec', 'si se borra la invitación, no sale');
delete from public.correo_outbox;
delete from public.avisos;

-- Preferencias --------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select results_eq('select * from public.mis_preferencias_avisos()',
  $$ values ('postulaciones', 'siempre'), ('vacantes', 'siempre') $$, 'el candidato elige dos cosas');
select is(pruebas.pista($$ select public.guardar_preferencia_avisos('vacantes', 'diario') $$), '23514',
  'el resumen por día es solo de la empresa');
select public.guardar_preferencia_avisos('vacantes', 'nunca');
select pruebas.salir();
insert into public.invitaciones (vacante_id, organizacion_id, candidato_id) values (:v_metepec, :org, :'ana');
select is(pruebas.correos_de(:'ana'), '', 'apagado: no hay correo');
select is(pruebas.campana_de(:'ana'), 1, 'pero sí aviso en la campana');
select pruebas.entrar_como(:'ana', 'candidato');
select results_eq('select * from public.mis_preferencias_avisos()',
  $$ values ('postulaciones', 'siempre'), ('vacantes', 'nunca') $$, 'apagar una no apaga la otra');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select results_eq('select * from public.mis_preferencias_avisos()', $$ values ('postulantes', 'siempre') $$,
  'la empresa sigue con la suya');
select is(pruebas.pista($$ select public.guardar_preferencia_avisos('vacantes', 'nunca') $$), 'sin_permiso',
  'y no cambia la del candidato');
select pruebas.salir();

-- Baja de un clic -----------------------------------------------------------------------------------
delete from public.invitaciones;
delete from public.correo_outbox;
insert into public.invitaciones (vacante_id, organizacion_id, candidato_id) values (:v_neza, :org, :'bety');
select baja as llave from public.preferencias_aviso where perfil_id = :'bety' and categoria = 'vacantes' \gset
set local role service_role;
select results_eq($$ select tipo, baja from public.tomar_correos(50) where correo = 'fase0-bety@pgtap.test' $$,
  format($$ values ('invitacion_vacante', %L::uuid) $$, :'llave'), 'lleva su enlace para apagarlo');
select is(public.baja_de_avisos(:'llave'), 'vacantes', 'que apaga solo esta categoría');
reset role;
select is((select coalesce(string_agg(categoria, ','), '') from public.preferencias_aviso
  where perfil_id = :'bety' and frecuencia = 'nunca'), 'vacantes', 'y deja las demás');

-- Una cuenta suspendida no recibe correos.
update public.preferencias_aviso set frecuencia = 'siempre' where perfil_id = :'ana';
insert into public.invitaciones (vacante_id, organizacion_id, candidato_id) values (:v_neza, :org, :'ana');
update public.perfiles set estado = 'suspendido' where id = :'ana';
set local role service_role;
select is((select count(*)::int from public.tomar_correos(50) where correo = 'fase0-ana@pgtap.test'), 0,
  'a una cuenta suspendida no se le escribe');
reset role;

select * from finish();
rollback;
