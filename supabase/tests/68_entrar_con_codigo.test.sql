-- Parte C · entrar con un código por correo (RF-03, D-125).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(10);
delete from public.codigos_de_acceso where true;

set local role service_role;
select is((select array_agg(public.contar_codigo('Ana@pgtap.test', 'intento')) from generate_series(1, 7)),
  '{t,t,t,t,t,f,f}'::boolean[], 'cinco intentos por hora');
select ok(not public.contar_codigo(' ana@PGTAP.test ', 'intento'), 'escribir el correo distinto no da más');
select ok(public.contar_codigo('ana@pgtap.test', 'envio'), 'los envíos se cuentan aparte');
select ok(public.contar_codigo('bety@pgtap.test', 'intento'), 'y cada correo por su lado');
select throws_ok('select * from public.codigos_de_acceso', '42501', null, 'ni la llave de servicio lee la tabla');
reset role;

select ok((select bool_and(c::text not like '%ana%') from public.codigos_de_acceso c), 'no guarda el correo');
update public.codigos_de_acceso set desde = now() - interval '61 minutes';
select ok(public.contar_codigo('ana@pgtap.test', 'intento'), 'a la hora se puede otra vez');
select ok(not has_function_privilege('anon', 'public.contar_codigo(text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.contar_codigo(text, text)', 'execute'),
  'nadie le gasta los intentos a otra persona desde la base');

update auth.users set email_confirmed_at = null where id = :'ana';
update auth.users set email_confirmed_at = now() where id = :'bety';
set local role service_role;
select is(array[public.falta_confirmar('Fase0-Ana@pgtap.test'), public.falta_confirmar('fase0-bety@pgtap.test'),
                public.falta_confirmar('nadie@pgtap.test')], '{t,f,f}'::boolean[], 'distingue una cuenta sin confirmar');
reset role;
select ok(not has_function_privilege('anon', 'public.falta_confirmar(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.falta_confirmar(text)', 'execute'), 'y nadie más lo pregunta');

select * from finish();
rollback;
