begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(26);

-- Solo cuentan las tres vacantes del escenario.
delete from public.vacantes where id not in (:v_neza, :v_metepec, :v_ajena);
delete from public.correo_outbox;

-- El final de un día del centro de México, dentro de n días.
create function pruebas.fin_del_dia(n integer) returns timestamptz language sql as $$
  select ((now() at time zone 'America/Mexico_City')::date + n + time '23:59:59') at time zone 'America/Mexico_City'
$$;
create function pruebas.correr() returns jsonb language plpgsql as $$
declare r jsonb;
begin
  set local role service_role;
  r := public.tareas_diarias_de_vacantes();
  reset role;
  return r;
end $$;
create function pruebas.correos() returns text language sql as $$
  select coalesce(string_agg(u.email || ' ' || c.datos::text, E'\n' order by u.email), '')
    from public.correo_outbox c join auth.users u on u.id = c.perfil_id
$$;

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select throws_ok('select public.tareas_diarias_de_vacantes()', '42501', null, 'solo la corre el servidor');
select throws_ok('select * from public.vacante_seguimiento', '42501', null, 'el seguimiento no se lee desde la app');
select pruebas.salir();

select is(pruebas.correr(), '{"por_vencer": 0, "vencidas": 0, "recordadas": 0, "pausadas": 0}'::jsonb,
  'sin nada pendiente no hace nada');

-- Por vencer ---------------------------------------------------------------------------------------
update public.vacantes set vence_en = pruebas.fin_del_dia(6) where id = :v_neza;
select is(pruebas.correr() ->> 'por_vencer', '0', 'a 6 días todavía no avisa');
update public.vacantes set vence_en = pruebas.fin_del_dia(5) where id in (:v_neza, :v_metepec);
select is(pruebas.correr() ->> 'por_vencer', '2', 'avisa a 5 días');
select is((select count(*)::int from public.correo_outbox where perfil_id = :'encargada'), 1,
  'a la encargada de su sucursal');
select is((select datos #>> '{vacantes,0,titulo}' from public.correo_outbox where perfil_id = :'duena'),
  'Enfermera Metepec', 'y a la dueña lo de la sucursal sin encargado');
select is((select count(*)::int from public.correo_outbox where perfil_id = :'reclutador'), 0,
  'al reclutador no: no puede hacer nada con la vacante');
select is(pruebas.correr() ->> 'por_vencer', '0', 'correr otra vez no repite');
delete from public.correo_outbox;

update public.vacantes set vence_en = vence_en - interval '3 days' where id = :v_neza;
update public.vacante_seguimiento set aviso_vence_en = aviso_vence_en - interval '3 days' where vacante_id = :v_neza;
select is(pruebas.correr() ->> 'por_vencer', '1', 'si se saltó el día 3, avisa al día 2');
select ok(pruebas.correos() like '%"dias": 2%', 'con los días que quedan de verdad');
delete from public.correo_outbox;

-- Un solo correo aunque sean varias.
update public.miembro_sucursales set sucursal_id = :metepec where perfil_id = :'encargada';
insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id) values (:org, :'encargada', :neza);
update public.vacantes set vence_en = now() - interval '1 second' where id = :v_neza;
update public.vacantes set vence_en = pruebas.fin_del_dia(3) where id = :v_metepec;
update public.vacante_seguimiento set aviso_dias = 0, aviso_vence_en = now() - interval '1 second' where vacante_id = :v_neza;
update public.vacantes set vence_en = pruebas.fin_del_dia(4) where id = :v_ajena;
select is(pruebas.correr() - 'recordadas' - 'pausadas', '{"por_vencer": 2, "vencidas": 1}'::jsonb, 'marca la vencida');
select is((select estado from public.vacantes where id = :v_neza), 'vencida', 'la vencida queda vencida');
delete from public.correo_outbox;
update public.vacante_seguimiento set aviso_dias = null, aviso_vence_en = null;
update public.vacantes set vence_en = pruebas.fin_del_dia(3), estado = 'publicada' where id = :v_neza;
select count(*) from pruebas.correr() \gset nada_
select is((select jsonb_array_length(datos -> 'vacantes') from public.correo_outbox where perfil_id = :'encargada'), 2,
  'un solo correo por persona con todas sus vacantes');
delete from public.correo_outbox;

update public.vacantes set vence_en = now() - interval '1 day', oculta_desde = now() - interval '2 days' where id = :v_ajena;
select is(pruebas.correr() ->> 'vencidas', '0', 'la pausada por seguridad no vence: recupera sus días');
update public.vacantes set oculta_desde = null, estado = 'pausada' where id = :v_ajena;
select is(pruebas.correr() ->> 'vencidas', '1', 'la que pausó la empresa sí vence');
delete from public.correo_outbox;

-- Sin atender --------------------------------------------------------------------------------------
update public.vacantes set vence_en = now() + interval '20 days';
-- La fecha de una postulación no se cambia; aquí se envejece a mano.
alter table public.postulaciones disable trigger postulaciones_cuidar;
update public.postulaciones set creado_en = now() - interval '20 days' where id = :'p_ana';
alter table public.postulaciones enable trigger postulaciones_cuidar;
select is(pruebas.correr() - 'por_vencer' - 'vencidas', '{"recordadas": 1, "pausadas": 0}'::jsonb,
  'aunque lleve 20 días, primero recuerda');
select is(pruebas.correr() ->> 'recordadas', '0', 'y no recuerda dos veces');
update public.vacante_seguimiento set recordada_en = now() - interval '7 days' where vacante_id = :v_neza;
delete from public.correo_outbox;
insert into public.config (clave, valor) values ('vacantes.dias_pausar_sin_atender', '0')
  on conflict (clave) do update set valor = excluded.valor;
select is(pruebas.correr() ->> 'pausadas', '0', 'con 0 en config no pausa');
delete from public.config where clave = 'vacantes.dias_pausar_sin_atender';
select is(pruebas.correr() ->> 'pausadas', '1', 'pausa 7 días después del recordatorio');
select is((select estado from public.vacantes where id = :v_neza), 'pausada', 'solo esa vacante');
select ok(pruebas.correos() like '%"pausada": true%', 'y lo avisa');
select is((select count(*)::int from public.auditoria where accion = 'vacante.pausar_sin_atender'
  and recurso_id = :v_neza), 1, 'queda en la bitácora');

select pruebas.entrar_como(:'duena', 'empresa');
update public.vacantes set estado = 'publicada' where id = :v_neza;
select pruebas.salir();
select is(pruebas.correr() - 'por_vencer' - 'vencidas', '{"recordadas": 0, "pausadas": 0}'::jsonb,
  'al reactivarla la cuenta empieza de nuevo');

-- Abrir el CV cuenta como atender.
update public.vacante_seguimiento set reactivada_en = null, recordada_en = null;
select pruebas.entrar_como(:'duena', 'empresa');
select count(*) from public.abrir_cv(:'p_ana') \gset nada_
select pruebas.salir();
select is(pruebas.correr() ->> 'recordadas', '0', 'si alguien abrió un CV, está atendida');

delete from public.vacantes where id = :v_neza;
select is((select count(*)::int from public.vacante_seguimiento where vacante_id = :v_neza), 0,
  'borrar la vacante borra su seguimiento');

select * from finish();
rollback;
