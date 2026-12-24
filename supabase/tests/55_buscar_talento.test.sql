-- Parte B · Fase 3 (RF-45): buscar en la base de talentos. Quién puede, filtros y la marca "cumple".
-- Escenario de _organizacion.psql: Ana y Bety (salud, Toluca, turno matutino, visibles).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- La dueña de una empresa verificada con plan activo encuentra a las candidatas visibles.
select pruebas.entrar_como(:'duena', 'empresa');
select ok(
  (select count(*) from public.buscar_talento()) >= 2,
  'la dueña encuentra a las candidatas de la base'
);
select is(
  (select count(*)::int from public.buscar_talento(null, 'restaurantes')),
  0,
  'el filtro de sector deja fuera a quien no es de ese sector'
);
select is(
  (select count(*)::int from public.buscar_talento(null, 'salud', 'Nezahualcóyotl')),
  0,
  'el filtro de municipio deja fuera a quien vive en otro lado'
);
select ok(
  (select count(*) from public.buscar_talento(null, 'salud', 'Toluca')) >= 2,
  'el filtro de municipio encuentra a quien sí vive ahí'
);
-- Turno blando: no quita a nadie, pero marca cumple=false si no encaja.
select is(
  (select bool_or(cumple) from public.buscar_talento(null, 'salud', null, 'nocturno')),
  false,
  'con turno que no encaja, nadie cumple (pero siguen saliendo)'
);
select is(
  (select bool_and(cumple) from public.buscar_talento(null, 'salud', null, 'matutino')),
  true,
  'con turno que encaja, cumplen'
);
-- El resumen no trae contacto.
select ok(
  not exists (
    select 1 from information_schema.routines r
     join information_schema.parameters p on p.specific_name = r.specific_name
    where r.routine_name = 'buscar_talento' and p.parameter_mode = 'OUT'
      and p.parameter_name in ('celular', 'correo')
  ),
  'buscar_talento no devuelve celular ni correo'
);
select pruebas.salir();

-- Un candidato no puede usar la base de talentos.
select pruebas.entrar_como(:'ana', 'candidato');
select is(
  (select count(*)::int from public.buscar_talento()),
  0,
  'un candidato no busca en la base de talentos'
);
select pruebas.salir();

select * from finish();
rollback;
