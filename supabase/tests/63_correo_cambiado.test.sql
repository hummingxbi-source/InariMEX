-- Parte C · avisar que cambió el correo de la cuenta (RF-06, D-120).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(6);
update auth.users set email_confirmed_at = now() where id = :'ana';
delete from public.correo_outbox where true;

update auth.users set email = upper(email) where id = :'ana';
select is((select count(*)::int from public.correo_outbox), 0, 'cambiar solo mayúsculas no avisa');

update auth.users set email = 'fase0-ana-nueva@pgtap.test' where id = :'ana';
select is((select string_agg(tipo || ':' || (datos ->> 'que') || ':' || correo, ',') from public.correo_outbox),
  'acceso_cambiado:correo:fase0-ana@pgtap.test', 'avisa al correo anterior');
select is((select count(*)::int from public.auditoria where accion = 'cuenta.correo' and recurso_id = :'ana'), 1, 'queda en la bitácora');
select ok((select detalle::text not like '%@%' from public.auditoria where accion = 'cuenta.correo' and recurso_id = :'ana'), 'sin las direcciones');

update auth.users set email_confirmed_at = null where id = :'duena';
update auth.users set email = 'fase0-otra@pgtap.test' where id = :'duena';
select is((select count(*)::int from public.correo_outbox), 1, 'a un correo sin confirmar no se le escribe');
select ok(not has_function_privilege('authenticated', 'privado.avisar_correo_cambiado()', 'execute'), 'nadie llama la función');

select * from finish();
rollback;
