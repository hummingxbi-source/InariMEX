-- Parte C · pre-registros de la landing (RF-84, D-097).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(23);
-- Solo cuenta lo de esta prueba; al final todo se deshace.
delete from public.preregistros_importados where id > 0;

create function pruebas.confirmar(p_correo text, p_rol text, p_confirmado boolean) returns uuid
language sql security definer set search_path = '' as $$
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, email_confirmed_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_correo, '{}',
          jsonb_build_object('rol_solicitado', p_rol), case when p_confirmado then now() end)
  returning id $$;
create function pruebas.importar(filas jsonb) returns text language sql as $$
  select pruebas.pista(format('select public.importar_preregistros(%L)', filas)) $$;
grant execute on function pruebas.importar to authenticated;
select pruebas.confirmar('pre-antes@pgtap.test', 'candidato', true) as antes \gset

select ok(not has_function_privilege('anon', 'public.importar_preregistros(jsonb)', 'execute'), 'sin cuenta no se importa');
select ok(not has_table_privilege('authenticated', 'public.preregistros_importados', 'insert, update, delete'), 'nadie escribe directo');
select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.importar('[{"tipo":"candidato","numero":1,"correo":"a@b.mx"}]'), 'sin_permiso', 'una empresa no importa');
select is(pruebas.pista('select public.vaciar_preregistros()'), 'sin_permiso', 'ni vacía la lista');
select is(pruebas.pista('select public.resumen_preregistros()'), 'sin_permiso', 'ni ve cuántos hay');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.importar('[]'), 'lista_invalida', 'una lista vacía no sirve');
select is(public.importar_preregistros('[
  {"tipo":"candidato","numero":1,"correo":"Pre-Antes@pgtap.test"},
  {"tipo":"candidato","numero":7,"correo":"pre-ana@pgtap.test"},
  {"tipo":"candidato","numero":4,"correo":" PRE-ANA@pgtap.test "},
  {"tipo":"candidato","numero":5,"correo":"pre-otra@pgtap.test"},
  {"tipo":"empresa","numero":1,"correo":"pre-ana@pgtap.test","sector":"salud"}]'),
  '{"nuevos": 4, "reconocidos": 1}'::jsonb, 'importa y reconoce a quien ya tenía cuenta');
select is((select numero from public.preregistros_importados where tipo = 'candidato' and correo = 'pre-ana@pgtap.test'), 4, 'un correo repetido cuenta una vez, con su primer número');
select is(public.importar_preregistros('[{"tipo":"candidato","numero":4,"correo":"pre-ana@pgtap.test"}]') ->> 'nuevos', '0', 'repetir el archivo no duplica');
select is(pruebas.importar('[{"tipo":"candidato","numero":9,"correo":"pre-n@pgtap.test"},{"tipo":"candidato","numero":4,"correo":"pre-x@pgtap.test"}]'), 'numero_repetido', 'un número no puede ser de dos correos');
select is((select count(*)::int from public.preregistros_importados), 4, 'y si algo falla no entra nada');
select pruebas.salir();

-- Abrir la cuenta -------------------------------------------------------------------------------------
select pruebas.confirmar('PRE-ana@pgtap.test', 'candidato', false) as ana_pre \gset
select is((select count(*)::int from public.preregistros_importados where usuario_id = :'ana_pre'), 0, 'sin confirmar el correo no se queda con el lugar');
update auth.users set email_confirmed_at = now() where id = :'ana_pre';
select is((select tipo || numero from public.preregistros_importados where usuario_id = :'ana_pre'), 'candidato4', 'al confirmarlo hereda su número, el de su tipo');
select is((select usuario_id from public.preregistros_importados where tipo = 'empresa'), null, 'el de empresa sigue libre');
select lives_ok($$select pruebas.confirmar('pre-nadie@pgtap.test', 'candidato', true)$$, 'quien no se pre-registró crea su cuenta igual');

select pruebas.entrar_como(:'ana_pre', 'candidato');
select is((select count(*)::int from public.preregistros_importados), 1, 'cada quien ve solo el suyo');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from public.preregistros_importados), 0, 'un administrador sin segundo factor no ve la lista');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(public.resumen_preregistros(), '{"candidatos":3,"candidatos_activados":2,"empresas":1,"empresas_activadas":0}'::jsonb, 'el resumen cuenta');
select pruebas.salir();

-- Borrar ------------------------------------------------------------------------------------------------
delete from auth.users where id = :'ana_pre';
select is((select count(*)::int from public.preregistros_importados where tipo = 'candidato'), 2, 'al borrar la cuenta se va su pre-registro');
select privado.borrar_preregistros_vencidos('2028-02-10 12:00-06');
select is((select count(*)::int from public.preregistros_importados), 3, 'antes de los 12 meses no se borra a nadie');
select privado.borrar_preregistros_vencidos('2028-02-11 12:00-06');
select is((select string_agg(correo, ' ') from public.preregistros_importados), 'pre-antes@pgtap.test', 'después, solo se queda quien abrió su cuenta');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(public.vaciar_preregistros(), 1, 'el administrador vacía la lista');
select pruebas.salir();
select is((select string_agg(accion, ' ' order by id) from public.auditoria where actor_id = :'admin' and accion like 'preregistros.%'),
  'preregistros.importar preregistros.importar preregistros.vaciar', 'todo queda en la bitácora');
select * from finish();
rollback;
