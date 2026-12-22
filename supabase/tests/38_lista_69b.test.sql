-- Parte C · lista 69-B (D-087).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(19);

delete from public.lista_69b where true;
delete from public.lista_69b_estado where true;

-- 1,000 RFC inventados más los que se pidan.
create function pruebas.cargar(p_presuntos text[], p_definitivos text[], p_relleno integer default 1000)
returns integer language sql as $$
  select public.guardar_lista_69b('v', '30 de noviembre de 2026', p_presuntos,
    p_definitivos || (select array_agg('ZZZ010101' || lpad(n::text, 3, '0')) from generate_series(0, p_relleno - 1) n))
$$;
create function pruebas.coinciden(p_org uuid) returns text language plpgsql as $$
declare r text;
begin
  perform pruebas.entrar_como((select id from auth.users where email = 'fase0-admin@pgtap.test'), 'admin', 'aal2');
  select coalesce(string_agg(c.rfc || ':' || c.situacion, ',' order by c.rfc), '') into r
    from public.coincidencias_69b(p_org) c;
  perform pruebas.salir();
  return r;
end;
$$;

insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado) values
  (:org, 'PGT010101AB1', 'Hospital Pgtap SA de CV', '57000', 'verificado'),
  (:org, 'PGT010101AB2', 'Otro Pgtap SA de CV', '57000', 'pendiente');
update public.verificaciones set creado_en = now() - interval '9 days' where organizacion_id = :org;

select ok(not has_function_privilege('authenticated', 'public.guardar_lista_69b(text, text, text[], text[])', 'execute')
      and not has_function_privilege('authenticated', 'public.lista_69b_sin_cambios()', 'execute')
      and not has_function_privilege('anon', 'public.coincidencias_69b(uuid)', 'execute'), 'solo el servidor la carga');
select is(public.version_lista_69b(), null, 'al inicio no hay versión');
select throws_ok($$ select pruebas.cargar('{}', '{}', 999) $$, '23514', null, 'una lista corta no se guarda');

select is(pruebas.cargar('{PGT010101AB1,PGT010101AB2}', '{}'), 1002, 'se guarda completa');
select is(public.version_lista_69b(), 'v', 'con su versión');
select is(pruebas.coinciden(:org), 'PGT010101AB1:presunto', 'avisa del RFC verificado, no del que está por revisar');
select is(pruebas.coinciden(:otra), '', 'cada empresa ve lo suyo');

select throws_ok($$ select pruebas.cargar('{}', '{}', 1000 - 201) $$, '23514', null, 'si se encoge de golpe, se queda la anterior');
select is((select registros from public.lista_69b_estado), 1002, 'sin tocarla');

-- La revisión se borra de la lista de pendientes hasta que cambie la situación.
update public.lista_69b set desde = now() - interval '5 days' where rfc = 'PGT010101AB1';
insert into public.verificaciones (organizacion_id, tipo, resultado, nota, creado_en)
values (:org, 'lista_69b', 'aprobada', 'Ya la revisé', now() - interval '1 day');
select is(pruebas.coinciden(:org), '', 'ya revisada, no insiste');
select pruebas.cargar('{PGT010101AB1}', '{}');
select is(pruebas.coinciden(:org), '', 'ni al volver a cargar lo mismo');
select pruebas.cargar('{PGT010101AB1}', '{PGT010101AB1}');
select is(pruebas.coinciden(:org), 'PGT010101AB1:definitivo', 'si empeora, avisa otra vez; repetido gana lo más grave');
insert into public.verificaciones (organizacion_id, tipo, resultado) values (:org, 'llamada', 'aprobada');
select isnt(pruebas.coinciden(:org), '', 'una llamada no cuenta como revisión');
insert into public.verificaciones (organizacion_id, tipo, resultado) values (:org, 'resolucion', 'aprobada');
select is(pruebas.coinciden(:org), '', 'aprobar la empresa sí');
delete from public.verificaciones where organizacion_id = :org;
select pruebas.cargar('{}', '{}');
select is(pruebas.coinciden(:org), '', 'si sale de la lista, se quita');

update public.lista_69b_estado set revisada_en = now() - interval '9 days';
select public.lista_69b_sin_cambios();
select ok((select revisada_en = now() from public.lista_69b_estado), 'sin cambios, queda la fecha de revisión');

select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.lista_69b) + (select count(*)::int from public.lista_69b_estado), 0,
  'una empresa no la lee');
select throws_ok($$ select * from public.coincidencias_69b() $$, '42501', null, 'ni las coincidencias');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select throws_ok($$ select * from public.coincidencias_69b() $$, '42501', null, 'el administrador necesita su segundo factor');
select pruebas.salir();

select * from finish();
rollback;
