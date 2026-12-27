-- Parte B · Fase 3 (RF-45): buscar en la base de talentos. Quién puede, filtros y la marca "cumple".
-- Las aserciones se acotan a Ana (Toluca, salud, turno matutino) porque la semilla trae más
-- candidatos de varios sectores; no se puede suponer que solo existen Ana y Bety.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- La dueña (empresa verificada, plan activo) encuentra a Ana por sector y municipio.
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  (select count(*)::int from public.buscar_talento(null, 'salud', 'Toluca') where perfil_id = :'ana'),
  1,
  'la dueña encuentra a una candidata visible de su sector y municipio'
);
-- El filtro de sector deja fuera a quien no es de ese sector (Ana es de salud).
select is(
  (select count(*)::int from public.buscar_talento(null, 'restaurantes') where perfil_id = :'ana'),
  0,
  'el filtro de sector deja fuera a una candidata de otro sector'
);
-- El filtro de municipio deja fuera a quien vive en otro lado (Ana vive en Toluca).
select is(
  (select count(*)::int from public.buscar_talento(null, 'salud', 'Nezahualcóyotl') where perfil_id = :'ana'),
  0,
  'el filtro de municipio deja fuera a quien vive en otro municipio'
);
-- Turno blando: no la quita, pero marca cumple=false si no encaja (Ana es matutino).
select is(
  (select cumple from public.buscar_talento(null, 'salud', 'Toluca', 'nocturno') where perfil_id = :'ana'),
  false,
  'con turno que no encaja, sigue saliendo pero no cumple'
);
select is(
  (select cumple from public.buscar_talento(null, 'salud', 'Toluca', 'matutino') where perfil_id = :'ana'),
  true,
  'con turno que encaja, cumple'
);
-- El resumen no trae contacto (ni celular ni correo como columnas de salida).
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
