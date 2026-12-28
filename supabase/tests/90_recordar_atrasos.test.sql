-- Parte C · recordatorio de lo que se atrasa en el panel (NT-19, D-156).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(17);

\set nueva '''f0000000-0000-4000-8000-000000000090'''

create function pruebas.plazo(p_desde text) returns text language sql as $$
  select to_char(privado.plazo_de_un_dia_habil((p_desde || ' America/Mexico_City')::timestamptz) at time zone 'America/Mexico_City', 'YYYY-MM-DD HH24:MI');
$$;
create function pruebas.recordar(p_ahora text) returns integer language sql as $$
  select public.recordar_atrasos((p_ahora || ' America/Mexico_City')::timestamptz);
$$;
create function pruebas.recordatorio(p_id uuid) returns text language sql as $$
  select string_agg((select string_agg((n ->> 'tipo') || ':' || (n ->> 'empresa'), ',') from jsonb_array_elements(c.datos -> 'nuevas') n)
           || ' de ' || (c.datos ->> 'total'), ' | ' order by c.referencia)
    from public.correo_outbox c where c.perfil_id = p_id and c.datos ->> 'atrasadas' = 'true';
$$;

-- El plazo. El 4 de enero de 2027 es lunes.
select is(pruebas.plazo('2027-01-04 15:00'), '2027-01-05 15:00', 'lunes: al día siguiente');
select is(pruebas.plazo('2027-01-07 15:00'), '2027-01-08 15:00', 'jueves: el viernes');
select is(pruebas.plazo('2027-01-08 15:00'), '2027-01-11 15:00', 'viernes: el lunes');
select is(pruebas.plazo('2027-01-09 15:00'), '2027-01-12 00:00', 'sábado: cuenta desde el lunes');
select is(pruebas.plazo('2027-01-10 23:59'), '2027-01-12 00:00', 'domingo: igual');

select ok(not has_function_privilege('authenticated', 'public.recordar_atrasos(timestamptz)', 'execute')
      and has_function_privilege('service_role', 'public.recordar_atrasos(timestamptz)', 'execute'), 'solo la tarea recuerda');

-- Lo que ya estaba en la base se da por avisado mucho después: no cuenta.
select public.avisar_administradores();
update public.avisos_admin set avisado_en = '2028-01-01';
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values (:nueva, 'Nueva Pgtap', 'pyme', 'salud', 'Toluca');
update public.organizaciones set estado_verificacion = 'en_revision' where id = :nueva;
insert into public.sucursales (organizacion_id, nombre_corto, domicilio, municipio, cp)
values (:org, 'Toluca', 'Calle Tres 3', 'Toluca', '50000');
select public.avisar_administradores();
update public.avisos_admin set avisado_en = '2027-01-08 15:00 America/Mexico_City' where clave like 'empresa:f0000000-0000-4000-8000-000000000090%';
update public.avisos_admin set avisado_en = '2027-01-11 10:00 America/Mexico_City'
 where avisado_en <> '2028-01-01' and clave like 'sucursal:%';

select is(pruebas.recordar('2027-01-09 09:00'), 0, 'en sábado no');
select is(pruebas.recordar('2027-01-11 09:00'), 0, 'el lunes por la mañana todavía no se cumple');
select is(pruebas.recordar('2027-01-11 16:00'), 0, 'por la tarde no se manda');
select is(pruebas.recordar('2027-01-12 07:59'), 0, 'ni antes de las 8');
select is(pruebas.recordar('2027-01-12 09:00'), 1, 'el martes sí, lo que se pasó');
select is(pruebas.recordar('2027-01-12 10:00'), 0, 'uno al día');
select is(pruebas.recordar('2027-01-13 08:00'), 2, 'al día siguiente se repite, con lo nuevo');
select is(pruebas.recordatorio(:'admin'),
  'empresa:Nueva Pgtap de 1 | empresa:Nueva Pgtap,sucursal:Hospital Jardín Pgtap de 2', 'de lo más viejo a lo más nuevo');
select is(pruebas.recordatorio(:'duena'), null, 'solo a los administradores');

-- Atendido o apagado ----------------------------------------------------------------------------------
update public.organizaciones set estado_verificacion = 'correccion_pedida' where id = :nueva;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.guardar_preferencia_avisos('administracion', 'nunca');
select pruebas.salir();
select is(pruebas.recordar('2027-01-14 08:00'), 1, 'lo que ya se atendió no se recuerda');
select is((select count(*)::int from public.correo_outbox where perfil_id = :'admin' and referencia = 'atrasos:2027-01-14'), 0,
  'quien los apagó no lo recibe');

select * from finish();
rollback;
