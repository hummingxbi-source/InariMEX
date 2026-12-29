-- Parte A · vacantes para ti, buscar y filtrar en la base, con páginas (RF-30, RF-31, RF-34, D-181).
begin;
\ir _apoyo.psql
-- Solo cuentan las vacantes de esta prueba.
delete from public.vacantes;
\ir _organizacion.psql
select plan(37);

create function pruebas.vacante(p_titulo text, p_cambios jsonb default '{}') returns uuid language sql as $$
  insert into public.vacantes (organizacion_id, titulo, sector, area, descripcion, sueldo_min, sueldo_max, turno,
    contrato, prestaciones, municipio, habilidades, experiencia_min_meses, escolaridad_min, estado, publicada_en)
  values ('f0000000-0000-4000-8000-000000000002', p_titulo, coalesce(p_cambios ->> 'sector', 'salud'),
    p_cambios ->> 'area', repeat('Descripción de prueba. ', 3), coalesce((p_cambios ->> 'min')::int, 12000),
    coalesce((p_cambios ->> 'max')::int, 14000), coalesce(p_cambios ->> 'turno', 'matutino'),
    coalesce(p_cambios ->> 'contrato', 'planta'), '{de_ley}', coalesce(p_cambios ->> 'municipio', 'Toluca'),
    coalesce((select array_agg(x) from jsonb_array_elements_text(p_cambios -> 'habilidades') x), '{}'),
    coalesce((p_cambios ->> 'meses')::smallint, 0), p_cambios ->> 'grado', 'publicada',
    now() - coalesce(p_cambios ->> 'hace', '1 hour')::interval)
  returning id;
$$;
create function pruebas.titulos(p_consulta text) returns text language plpgsql as $$
declare r text;
begin
  execute 'select string_agg(x.titulo, '','' order by x.n) from (select t.titulo, row_number() over () as n from '
          || p_consulta || ' t) x' into r;
  return coalesce(r, '');
end;
$$;
grant execute on function pruebas.titulos(text) to authenticated;

update public.candidatos set habilidades = '{Curación de heridas,Excel}' where perfil_id = :'ana';
insert into public.formaciones (candidato_id, grado, escuela) values (:'ana', 'tecnico', 'Escuela Ficticia');
insert into public.certificaciones (candidato_id, nombre) values (:'ana', 'RCP básico');

select pruebas.vacante('Pide mucho', '{"municipio":"Texcoco","turno":"nocturno","min":5000,"max":6000,
  "habilidades":["Rayos X"],"meses":60,"grado":"maestria","hace":"3 hours"}') as v_mucho \gset
select pruebas.vacante('Turno mixto', '{"turno":"mixto","habilidades":["curacion","Pediatría"],"hace":"4 hours"}') as v_mixto \gset
select pruebas.vacante('Cerca y nueva', '{"municipio":"TOLUCA","area":"Urgencias","hace":"5 minutes"}') as v_cerca \gset
select pruebas.vacante('Con RCP', '{"habilidades":["rcp"],"meses":24,"grado":"tecnico","min":8500,"max":8800}') as v_rcp \gset
select pruebas.vacante('Hace un mes', '{"contrato":"temporal","hace":"29 days"}') as v_mes \gset
select pruebas.vacante('Cocinero', '{"sector":"restaurantes","min":20000,"max":25000,"hace":"2 hours"}') as v_cocina \gset
select pruebas.vacante('Mesera', '{"sector":"restaurantes","municipio":"Metepec","hace":"1 minute"}') as v_mesera \gset

-- La misma coincidencia que se guarda al postularse ----------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
create temp table lista as select * from public.buscar_vacantes(p_limite => 50);
create temp table resumen as select public.resumen_de_vacantes(40, 85) as r;
select pruebas.salir();
select is((select count(*)::int from lista), 10, 'todas las publicadas');
select is(
  (select count(*)::int from lista l join public.vacantes v using (id)
    where v.sector = 'salud' and l.coincidencia is distinct from privado.calcular_coincidencia(:'ana', l.id)),
  0, 'el porcentaje es el mismo que calcular_coincidencia');
select ok((select count(distinct coincidencia) >= 5 from lista), 'y los casos no dan todos lo mismo');
update public.config set valor = '{"zona":0,"turno":0,"sueldo":10,"habilidades":50,"experiencia":20,"escolaridad":20}'
 where clave = 'coincidencia.pesos';
insert into public.config (clave, valor)
select 'coincidencia.pesos', '{"zona":0,"turno":0,"sueldo":10,"habilidades":50,"experiencia":20,"escolaridad":20}'
 where not exists (select 1 from public.config where clave = 'coincidencia.pesos');
select pruebas.entrar_como(:'ana', 'candidato');
create temp table con_otros_pesos as select id, coincidencia from public.buscar_vacantes(p_sector => 'salud');
select pruebas.salir();
select is((select count(*)::int from con_otros_pesos
            where coincidencia is distinct from privado.calcular_coincidencia(:'ana', id)),
  0, 'también con otros pesos (D-108)');
select isnt((select coincidencia from con_otros_pesos where id = :'v_mucho'),
  (select coincidencia from lista where id = :'v_mucho'), 'y los pesos sí cuentan');
delete from public.config where clave = 'coincidencia.pesos';

-- Orden -------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.titulos('public.buscar_vacantes(p_limite => 2)'), 'Enfermera ajena,Cerca y nueva',
  'primero la que más coincide y, si empatan, la más nueva');
select is((select array_agg(titulo order by n) from (select titulo, coincidencia, row_number() over () as n
    from public.buscar_vacantes()) x where coincidencia is null), '{Mesera,Cocinero}',
  'las de otro sector no llevan porcentaje y van por fecha');
select is((select max(n) from (select coincidencia, row_number() over () as n from public.buscar_vacantes()) x
    where coincidencia is not null)::int, 8, 'y siempre después de las de su sector');

-- Filtros -----------------------------------------------------------------------------------------------
select is(pruebas.titulos($$public.buscar_vacantes(p_sector => 'restaurantes')$$), 'Mesera,Cocinero', 'sector');
select is(pruebas.titulos($$public.buscar_vacantes(p_municipio => 'nezahualcoyotl')$$), 'Enfermera Neza',
  'municipio, sin importar acentos');
select is(pruebas.titulos($$public.buscar_vacantes(p_turno => 'nocturno')$$), 'Pide mucho', 'turno');
select is(pruebas.titulos($$public.buscar_vacantes(p_contrato => 'temporal')$$), 'Hace un mes', 'contrato');
select is(pruebas.titulos($$public.buscar_vacantes(p_sueldo => 15000)$$), 'Cocinero', 'que pague al menos');
select is((select count(*)::int from public.buscar_vacantes(p_semana => true)), 9, 'publicadas esta semana');
select is(pruebas.titulos($$public.buscar_vacantes(p_texto => 'URGENCIAS')$$), 'Cerca y nueva', 'busca en el área');
select is(pruebas.titulos($$public.buscar_vacantes(p_texto => 'pediatria')$$), 'Turno mixto', 'en las habilidades');
select is(pruebas.titulos($$public.buscar_vacantes(p_texto => 'jardín metepec')$$), 'Enfermera Metepec',
  'todas las palabras, aunque estén en datos distintos');
select is(pruebas.titulos($$public.buscar_vacantes(p_texto => 'jardín plomero')$$), '', 'si falta una, no sale');
select is(pruebas.titulos($$public.buscar_vacantes(p_texto => '100%')$$), '', 'los signos se buscan tal cual');
select is(pruebas.titulos($$public.buscar_vacantes(p_texto => 'cocinero', p_sector => 'salud')$$), '',
  'los filtros se suman');

-- Para ti y otras (D-131) ---------------------------------------------------------------------------------
select is(
  (select count(*)::int from public.buscar_vacantes(p_desde => 40)) + (select count(*)::int from public.buscar_vacantes(p_menos_de => 40)),
  10, 'entre las dos están todas');
select is(pruebas.titulos('public.buscar_vacantes(p_menos_de => 40)'), 'Pide mucho,Mesera,Cocinero',
  'otras: las de su sector que coinciden menos y luego las de otros');
select ok(not exists (select 1 from public.buscar_vacantes(p_sin_postular => true) where id = :v_neza),
  'sin las que ya se postuló');
select is(pruebas.titulos(format('public.buscar_vacantes(p_ids => array[%L, %L]::uuid[])', :'v_cocina', :'v_cerca')),
  'Cerca y nueva,Cocinero', 'por id, aunque sean de otro sector');

-- Páginas -------------------------------------------------------------------------------------------------
select pruebas.salir();
create function pruebas.recorrer(p_limite int) returns int language plpgsql as $$
declare v record; ultimo record; vueltas int := 0;
begin
  loop
    vueltas := vueltas + 1;
    ultimo := null;
    for v in select * from public.buscar_vacantes(p_limite => p_limite,
        p_despues_coincidencia => current_setting('pruebas.c', true)::int,
        p_despues_fecha => nullif(current_setting('pruebas.f', true), '')::timestamptz,
        p_despues_id => nullif(current_setting('pruebas.i', true), '')::uuid)
    loop
      insert into pruebas_paginas (id, total) values (v.id, v.total);
      ultimo := v;
    end loop;
    exit when ultimo is null or vueltas > 20;
    perform set_config('pruebas.c', coalesce(ultimo.coincidencia, -1)::text, true),
            set_config('pruebas.f', ultimo.publicada_en::text, true),
            set_config('pruebas.i', ultimo.id::text, true);
  end loop;
  return vueltas;
end;
$$;
create temp table pruebas_paginas (n int generated always as identity, id uuid, total int);
grant all on pruebas_paginas to authenticated;
grant execute on function pruebas.recorrer(int) to authenticated;
select set_config('pruebas.c', '1000', true);
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.recorrer(3), 5, '10 vacantes de 3 en 3: 4 páginas y una vacía');
select is((select count(distinct id)::int from pruebas_paginas), 10, 'salen todas');
select is((select count(*)::int from pruebas_paginas), 10, 'y ninguna dos veces');
select is((select array_agg(id order by n) from pruebas_paginas),
  (select array_agg(id order by n) from (select id, row_number() over () as n from public.buscar_vacantes()) x),
  'en el mismo orden que de una sola vez');
select is((select min(total) || '-' || max(total) from pruebas_paginas), '10-10', 'el total no baja con las páginas');

-- El resumen ----------------------------------------------------------------------------------------------
select pruebas.salir();
select is((select (r ->> 'publicadas') || ',' || (r ->> 'de_tu_sector') || ',' || (r ->> 'para_ti') from resumen),
  '10,8,7', 'cuántas hay, de su sector y para ella');
select is((select (r ->> 'muy_bien')::int from resumen), (select count(*)::int from lista where coincidencia >= 85),
  'y cuántas le quedan muy bien');
select is((select count(*)::int from resumen, jsonb_array_elements_text(r -> 'municipios') m where lower(m) = 'toluca'), 1,
  'un municipio escrito de dos formas sale una vez');
select ok((select not (r -> 'turnos_de_tu_sector') ? 'vespertino' and (r -> 'turnos_de_tu_sector') ? 'nocturno' from resumen),
  'solo turnos que sí hay');

-- Quién ve qué ----------------------------------------------------------------------------------------------
update public.vacantes set estado = 'pausada' where id = :'v_cerca';
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.buscar_vacantes(p_ids => array[:'v_cerca']::uuid[])), 0,
  'una en pausa no sale ni pidiéndola por id');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.buscar_vacantes()), 0, 'una empresa no recibe nada');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.resumen_de_vacantes(integer, integer)', 'execute')
      and not exists (select 1 from pg_proc p where p.oid::regproc::text in ('buscar_vacantes', 'public.buscar_vacantes')
                       and has_function_privilege('anon', p.oid, 'execute')), 'sin sesión no se puede preguntar');
select ok(not has_function_privilege('authenticated', 'privado.mis_vacantes()', 'execute'),
  'la función interna no se llama desde fuera');

select * from finish();
rollback;
