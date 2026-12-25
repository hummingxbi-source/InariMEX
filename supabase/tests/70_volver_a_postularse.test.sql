-- Volver a postularse después de retirarse (RN-17, D-130).
begin;
\ir _apoyo.psql
select plan(11);

select pruebas.crear_usuario('vuelve@pgtap.test', 'candidato') as cand \gset
select pruebas.crear_usuario('vuelve-emp@pgtap.test', 'empresa') as emp \gset
insert into public.candidatos (perfil_id, municipio, sector, sueldo_min, turnos)
values (:'cand', 'Toluca', 'salud', 9000, '{matutino}');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
values ('cccccccc-0000-4000-8000-000000000070', 'Clínica Vuelve Ficticia', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id) values ('cccccccc-0000-4000-8000-000000000070', :'emp');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio, estado, publicada_en
) values ('dddddddd-0000-4000-8000-000000000070', 'cccccccc-0000-4000-8000-000000000070', 'Vuelve', 'salud',
  repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca', 'publicada', now());

select pruebas.entrar_como(:'cand', 'candidato');
select public.postularme('dddddddd-0000-4000-8000-000000000070') as p1 \gset
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000070') $$,
  '23505', 'Ya te postulaste a esta vacante', 'con una activa no se postula otra vez'
);
select lives_ok(format($$ select public.cambiar_estado_postulacion(%L, 'retirada') $$, :'p1'), 'se retira');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000070') $$,
  '23514', 'Podrás volver a postularte dos días después de haberte retirado', 'recién retirada: tiene que esperar'
);
select pruebas.salir();

-- El historial no se puede modificar: solo aquí, para simular que pasó el tiempo.
alter table public.postulacion_eventos disable trigger user;
update public.postulacion_eventos set creado_en = now() - interval '47 hours'
 where postulacion_id = :'p1' and a_estado = 'retirada';
select pruebas.entrar_como(:'cand', 'candidato');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000070') $$,
  '23514', null, 'a las 47 horas todavía no'
);
-- La pantalla lee la fecha del detalle: ISO en UTC.
create function pg_temp.detalle() returns text language plpgsql as $$
declare d text;
begin
  perform public.postularme('dddddddd-0000-4000-8000-000000000070');
  return null;
exception when others then
  get stacked diagnostics d = pg_exception_detail;
  return d;
end $$;
select is(pg_temp.detalle(), to_char((now() + interval '1 hour') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'el detalle dice desde cuándo, en UTC');
select pruebas.salir();

update public.postulacion_eventos set creado_en = now() - interval '48 hours'
 where postulacion_id = :'p1' and a_estado = 'retirada';
select pruebas.entrar_como(:'cand', 'candidato');
select public.postularme('dddddddd-0000-4000-8000-000000000070') as p2 \gset
select isnt(:'p2'::uuid, :'p1'::uuid, 'a las 48 horas se crea una postulación nueva');
select is((select count(*)::int from public.mis_postulaciones() where vacante_id = 'dddddddd-0000-4000-8000-000000000070'),
  2, 'la retirada se queda en su historial');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000070') $$,
  '23505', null, 'otra vez hay una sola activa'
);
select pruebas.salir();

select pruebas.entrar_como(:'emp', 'empresa');
select is((select count(*)::int from public.resumen_postulantes('dddddddd-0000-4000-8000-000000000070')),
  1, 'la empresa la ve una sola vez');
select lives_ok(format($$ select public.cambiar_estado_postulacion(%L, 'descartado') $$, :'p2'), 'la empresa la descarta');
select pruebas.salir();

select pruebas.entrar_como(:'cand', 'candidato');
select throws_ok(
  $$ select public.postularme('dddddddd-0000-4000-8000-000000000070') $$,
  '23505', null, 'quien fue descartado no vuelve a esa vacante'
);
select pruebas.salir();

select * from finish();
rollback;
