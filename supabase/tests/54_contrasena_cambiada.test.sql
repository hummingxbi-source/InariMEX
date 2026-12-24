-- Parte C · avisar que cambió la contraseña (RF-06, D-119).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(8);
delete from public.correo_outbox where true;
delete from public.avisos where true;
update auth.users set encrypted_password = 'vieja', email_confirmed_at = now() where id = :'ana';
delete from public.correo_outbox where true;
delete from public.avisos where true;

update auth.users set encrypted_password = 'vieja', updated_at = now() where id = :'ana';
select is((select count(*)::int from public.correo_outbox), 0, 'guardar la misma no avisa');

update auth.users set encrypted_password = 'nueva' where id = :'ana';
select is((select string_agg(tipo || ':' || (datos ->> 'que') || ':' || perfil_id, ',') from public.correo_outbox),
  'acceso_cambiado:contrasena:' || :'ana', 'cambiarla manda un correo a su dueña');
select is((select count(*)::int from public.avisos where perfil_id = :'ana' and tipo = 'acceso_cambiado'), 1, 'y un aviso en la app');
select is((select count(*)::int from public.auditoria where accion = 'cuenta.contrasena' and recurso_id = :'ana'), 1, 'queda en la bitácora');
select ok((select detalle::text not like '%nueva%' from public.auditoria where accion = 'cuenta.contrasena' and recurso_id = :'ana'), 'sin la contraseña');
select is(privado.categoria_de_correo('acceso_cambiado'), null, 'este correo no se puede apagar');

update auth.users set encrypted_password = 'v1', email_confirmed_at = null where id = :'duena';
update auth.users set encrypted_password = 'v2' where id = :'duena';
select is((select count(*)::int from public.correo_outbox where perfil_id = :'duena' and datos ->> 'que' = 'contrasena'), 0,
  'a un correo sin confirmar no se le escribe');
select ok(not has_function_privilege('authenticated', 'privado.avisar_contrasena_cambiada()', 'execute'), 'nadie llama la función');

select * from finish();
rollback;
