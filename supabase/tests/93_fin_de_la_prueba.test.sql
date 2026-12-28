-- Parte C · la prueba gratis está por terminar (NT-13, RN-08, D-160).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(18);

delete from public.correo_outbox;
delete from public.avisos;
create function pruebas.avisos_de(p_id uuid) returns text language sql as $$
  select coalesce(string_agg(c.datos ->> 'dias', ',' order by (c.datos ->> 'dias')::int desc), '')
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'prueba_por_terminar';
$$;
-- Pone la prueba sin pasar por las reglas de cambio de plan.
create function pruebas.en_prueba(p_org uuid, p_vence timestamptz, p_estado text default 'prueba') returns void language plpgsql as $$
begin
  set local session_replication_role = replica;
  update public.organizacion_plan set estado = p_estado, vence_en = p_vence where organizacion_id = p_org;
  set local session_replication_role = origin;
end;
$$;

select ok((select relrowsecurity from pg_class where oid = 'public.prueba_avisos'::regclass), 'con RLS');
select ok(not has_table_privilege('authenticated', 'public.prueba_avisos', 'select')
      and not has_table_privilege('service_role', 'public.prueba_avisos', 'select'), 'nadie la lee desde la app');
select ok(not has_function_privilege('authenticated', 'public.avisar_fin_de_prueba(timestamptz)', 'execute')
      and has_function_privilege('service_role', 'public.avisar_fin_de_prueba(timestamptz)', 'execute'),
  'solo la corre la tarea');

-- Termina el 20 de marzo de 2100 a las 18:00 en México; la tarea corre a las 7:00. ------------------
select pruebas.en_prueba(:org, '2100-03-21 00:00+00');
select public.avisar_fin_de_prueba('2100-03-16 13:00+00');
select is(pruebas.avisos_de(:'duena'), '', 'faltan 4 días: todavía no');
select public.avisar_fin_de_prueba('2100-03-17 13:00+00');
select is(pruebas.avisos_de(:'duena'), '3', 'faltan 3 días: avisa');
select results_eq(
  format($$ select datos ->> 'empresa', (datos ->> 'vacantes')::int, (datos ->> 'termina')::timestamptz
    from public.correo_outbox where perfil_id = %L $$, :'duena'),
  $$ values ('Hospital Jardín Pgtap', 2, timestamptz '2100-03-21 00:00+00') $$, 'con la empresa, sus vacantes y la fecha');
select is(pruebas.avisos_de(:'encargada') || pruebas.avisos_de(:'reclutador'), '', 'solo al dueño');
select is((select count(*)::int from public.avisos where perfil_id = :'duena' and tipo = 'prueba_por_terminar'), 1,
  'y en la campana');
select public.avisar_fin_de_prueba('2100-03-17 13:00+00');
select public.avisar_fin_de_prueba('2100-03-18 13:00+00');
select public.avisar_fin_de_prueba('2100-03-19 13:00+00');
select is(pruebas.avisos_de(:'duena'), '3', 'no se repite');
select public.avisar_fin_de_prueba('2100-03-20 13:00+00');
select is(pruebas.avisos_de(:'duena'), '3,0', 'el último día avisa otra vez');
select public.avisar_fin_de_prueba('2100-03-20 14:00+00');
select public.avisar_fin_de_prueba('2100-03-21 13:00+00');
select is(pruebas.avisos_de(:'duena'), '3,0', 'y ya terminada, nada');

-- Si termina de madrugada, el último aviso sale el día anterior.
delete from public.correo_outbox;
select pruebas.en_prueba(:org, '2100-05-20 08:00+00');
select public.avisar_fin_de_prueba('2100-05-19 13:00+00');
select is(pruebas.avisos_de(:'duena'), '1', 'nunca después de que terminó');

-- Si la tarea no corrió, un solo aviso con los días que quedan.
delete from public.correo_outbox;
select pruebas.en_prueba(:org, '2100-07-20 20:00+00');
select public.avisar_fin_de_prueba('2100-07-18 13:00+00');
select is(pruebas.avisos_de(:'duena'), '2', 'dice los días que de verdad faltan');

-- A quién no ----------------------------------------------------------------------------------------
delete from public.correo_outbox;
delete from public.prueba_avisos;
select pruebas.en_prueba(:org, '2100-09-20 20:00+00', 'activo');
select public.avisar_fin_de_prueba('2100-09-18 13:00+00');
select is(pruebas.avisos_de(:'duena'), '', 'a quien ya tiene plan, nada');
select pruebas.en_prueba(:org, '2100-09-20 20:00+00');
update public.organizaciones set estado_seguridad = 'suspendida' where id = :org;
delete from public.correo_outbox;
select public.avisar_fin_de_prueba('2100-09-18 13:00+00');
select is(pruebas.avisos_de(:'duena'), '', 'ni a una empresa suspendida');
update public.organizaciones set estado_seguridad = 'normal' where id = :org;
select public.avisar_fin_de_prueba('2100-09-18 13:00+00');
select is(pruebas.avisos_de(:'duena'), '2', 'si la reactivan a tiempo, sí');

-- Lo que el correo dice que pasa al terminar, pasa. -------------------------------------------------
select pruebas.en_prueba(:org, now() - interval '1 hour');
select is((select count(*)::int from privado.vacantes_sin_cuenta() v where v.organizacion_id = :org), 0,
  'los candidatos dejan de ver sus vacantes');
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p_ana')), 'bien',
  'y todavía puede contestar a quien ya se postuló');
select pruebas.salir();

select * from finish();
rollback;
