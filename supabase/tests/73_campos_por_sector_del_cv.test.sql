-- Parte A · campos por sector en el CV (D-134).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(12);

select pruebas.entrar_como(:'ana', 'candidato');
select is((select campos_sector from public.candidatos), '{}'::jsonb, 'empieza vacío');
select is(
  pruebas.pista($$ update public.candidatos set campos_sector = '{"guardias": true, "esquemaGuardia": ["12x36"]}' $$),
  'bien', 'la candidata guarda los suyos'
);
select is(pruebas.pista($$ update public.candidatos set campos_sector = '[]' $$), '23514', 'tiene que ser un objeto');
select is(
  pruebas.pista($$ update public.candidatos set campos_sector = jsonb_build_object('area', (select string_agg(md5(i::text), '') from generate_series(1, 200) i)) $$),
  '23514', 'y no pasar de 4 KB'
);
update public.candidatos set sector = 'salud', municipio = 'Metepec';
select is((select campos_sector ->> 'guardias' from public.candidatos), 'true', 'guardar el mismo sector no los toca');
select pruebas.salir();

select pruebas.entrar_como(:'bety', 'candidato');
update public.candidatos set campos_sector = '{"guardias": false}' where perfil_id = :'ana';
select pruebas.salir();
select is((select campos_sector ->> 'guardias' from public.candidatos where perfil_id = :'ana'), 'true', 'otra candidata no los cambia');

select pruebas.entrar_como(:'encargada', 'empresa');
select is_empty('select campos_sector from public.candidatos', 'la empresa no los lee de la tabla');
select is((select sector from public.abrir_cv(:'p_ana')), 'salud', 'abrir el CV sigue igual');
update public.candidatos set campos_sector = '{}' where perfil_id = :'ana';
select pruebas.salir();
select is((select campos_sector ->> 'guardias' from public.candidatos where perfil_id = :'ana'), 'true', 'ni los cambia');

select pruebas.entrar_como(:'ana', 'candidato');
update public.candidatos set sector = 'restaurantes';
select is((select campos_sector from public.candidatos), '{}'::jsonb, 'al cambiar de sector se vacían');
update public.candidatos set sector = 'escuelas', campos_sector = '{"nivel": ["primaria"]}';
select is((select campos_sector from public.candidatos), '{"nivel": ["primaria"]}'::jsonb, 'salvo que lleguen los nuevos a la vez');
update public.candidatos set sector = null;
select is((select campos_sector from public.candidatos), '{}'::jsonb, 'también al quitar el sector');
select pruebas.salir();
select * from finish();
rollback;
