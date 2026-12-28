-- Parte C · lo que se borra al cumplir su plazo (D-166).
begin;
\ir _apoyo.psql
select plan(18);

select pruebas.crear_usuario('plazos-nunca@pgtap.test', 'candidato') as nunca \gset
select pruebas.crear_usuario('plazos-reciente@pgtap.test', 'candidato') as reciente \gset
select pruebas.crear_usuario('plazos-insiste@pgtap.test', 'empresa') as insiste \gset
select pruebas.crear_usuario('plazos-usa@pgtap.test', 'candidato') as usa \gset
select pruebas.crear_usuario('plazos-admin@pgtap.test', 'admin') as jefa \gset
update auth.users set created_at = now() - interval '31 days', confirmation_sent_at = now() - interval '31 days'
 where id in (:'nunca', :'insiste', :'usa', :'jefa');
update auth.users set created_at = now() - interval '29 days' where id = :'reciente';
update auth.users set confirmation_sent_at = now() - interval '2 days' where id = :'insiste';
update auth.users set email_confirmed_at = now() - interval '31 days' where id = :'usa';

create function pruebas.anotar_acceso(p_dias integer, p_datos json) returns void language sql as $$
  insert into auth.audit_log_entries (id, payload, created_at) values (gen_random_uuid(), p_datos, now() - make_interval(days => p_dias))
$$;
create function pruebas.accesos() returns text language sql as $$
  select coalesce(string_agg(payload ->> 'prueba', ',' order by payload ->> 'prueba'), '')
    from auth.audit_log_entries where payload ->> 'prueba' is not null
$$;
select pruebas.anotar_acceso(89, json_build_object('prueba', 'a', 'actor_id', :'usa', 'actor_username', 'plazos-usa@pgtap.test'));
select pruebas.anotar_acceso(91, json_build_object('prueba', 'b', 'actor_id', :'usa'));
select pruebas.anotar_acceso(1, json_build_object('prueba', 'c', 'actor_id', gen_random_uuid()));
select pruebas.anotar_acceso(1, json_build_object('prueba', 'd', 'actor_id', '00000000-0000-0000-0000-000000000000',
  'traits', json_build_object('user_id', gen_random_uuid(), 'user_email', 'ya-no-esta@pgtap.test')));
select pruebas.anotar_acceso(1, json_build_object('prueba', 'e', 'actor_id', '00000000-0000-0000-0000-000000000000',
  'traits', json_build_object('user_id', :'usa')));

insert into public.avisos (perfil_id, tipo, datos, creado_en) values
  (:'usa', 'reporte_resuelto', '{"prueba": "nuevo"}', now() - interval '179 days'),
  (:'usa', 'reporte_resuelto', '{"prueba": "viejo"}', now() - interval '181 days');
insert into auth.sessions (id, user_id, created_at, refreshed_at) values
  ('95000000-0000-4000-8000-000000000001', :'usa', now() - interval '400 days', now() - interval '10 days'),
  ('95000000-0000-4000-8000-000000000002', :'usa', now() - interval '400 days', now() - interval '366 days'),
  ('95000000-0000-4000-8000-000000000003', :'usa', now() - interval '400 days', null),
  ('95000000-0000-4000-8000-000000000004', :'usa', now(), null);

select ok(not has_function_privilege('anon', 'public.olvidar_vencidos()', 'execute')
      and not has_function_privilege('authenticated', 'public.olvidar_vencidos()', 'execute'), 'solo la llama el servidor');

insert into public.config (clave, valor) values ('limpieza.dias_sin_confirmar', '0'), ('limpieza.dias_registro_de_accesos', '0'),
  ('limpieza.dias_avisos', '0'), ('limpieza.dias_sesion_sin_usar', '0');
select lives_ok('select public.olvidar_vencidos()', 'corre con todo apagado');
select ok(exists (select 1 from auth.users where id = :'nunca'), 'con 0 no se borran cuentas');
select is((select count(*)::int from public.avisos where perfil_id = :'usa'), 2, 'ni avisos');
select is((select count(*)::int from auth.sessions where user_id = :'usa'), 4, 'ni sesiones');
select is(pruebas.accesos(), 'a,b,e', 'del registro de accesos solo sale lo de cuentas borradas');
delete from public.config where clave like 'limpieza.dias_%';

select public.olvidar_vencidos() as hecho \gset
select ok((:'hecho'::jsonb ->> 'cuentas')::int >= 1, 'dice cuántas cuentas borró');
select is((:'hecho'::jsonb ->> 'fallidas')::int, 0, 'y que nada falló');
select ok(not exists (select 1 from auth.users where id = :'nunca'), 'se va quien nunca confirmó en 30 días');
select ok(exists (select 1 from auth.users where id = :'reciente'), 'no quien lleva menos');
select ok(exists (select 1 from auth.users where id = :'insiste'), 'ni quien pidió otro correo hace poco');
select ok(exists (select 1 from auth.users where id = :'usa'), 'ni quien ya confirmó');
select ok(exists (select 1 from auth.users where id = :'jefa'), 'ni un administrador');
select is((select detalle from public.auditoria where accion = 'cuenta.borrar' and recurso_id = :'nunca'),
  '{"sin_confirmar": true}'::jsonb, 'queda en la bitácora por qué');
select is(pruebas.accesos(), 'a,e', 'el registro de accesos dura 90 días');
select is((select string_agg(datos ->> 'prueba', ',') from public.avisos where perfil_id = :'usa'), 'nuevo', 'los avisos, 180');
select is((select string_agg(right(id::text, 1), ',' order by id) from auth.sessions where user_id = :'usa'), '1,4',
  'las sesiones, un año sin usarse');
select is((public.olvidar_vencidos() - 'accesos'), '{"cuentas": 0, "avisos": 0, "sesiones": 0, "fallidas": 0}'::jsonb, 'repetirla no borra nada más');

select * from finish();
rollback;
