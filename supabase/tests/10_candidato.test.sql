-- Parte A · RLS de candidatos, experiencias, formaciones y certificaciones (matriz 6.1).
begin;
\ir _apoyo.psql
select plan(27);

select pruebas.crear_usuario('ana@pgtap.test', 'candidato') as ana \gset
select pruebas.crear_usuario('luis@pgtap.test', 'candidato') as luis \gset
select pruebas.crear_usuario('carla@pgtap.test', 'candidato') as carla \gset
select pruebas.crear_usuario('beto@pgtap.test', 'empresa') as beto \gset
select pruebas.crear_usuario('admin@pgtap.test', 'admin') as admin \gset

-- Renglones de partida (como postgres, sin RLS).
insert into public.candidatos (perfil_id) values (:'luis');
insert into public.candidato_contacto (candidato_id, celular) values (:'luis', '5511111111');
insert into public.experiencias (candidato_id, puesto, empresa, inicio)
values (:'luis', 'Cocinero', 'Fonda Ficticia', date '2021-01-01');
insert into public.formaciones (candidato_id, grado, escuela)
values (:'luis', 'preparatoria', 'Prepa Ejemplo');
insert into public.certificaciones (candidato_id, nombre) values (:'luis', 'Manejo higiénico');

---------------------------------------------------------------------------------------------------
-- La candidata Ana
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');

select lives_ok(
  format($$ insert into public.candidatos (perfil_id) values (%L) $$, :'ana'),
  'la candidata crea su renglón'
);
select throws_ok(
  format($$ insert into public.candidatos (perfil_id) values (%L) $$, :'carla'),
  '42501', null, 'no crea el renglón de otra candidata'
);
select results_eq(
  'select perfil_id from public.candidatos',
  format('values (%L::uuid)', :'ana'),
  'solo ve su propio renglón de candidato'
);
select lives_ok(
  $$ update public.candidatos set sector = 'salud', turnos = '{matutino}' $$,
  'edita sus datos'
);
select throws_ok(
  $$ update public.candidatos set foto_path = 'otra/persona.webp' $$,
  '23514', null, 'foto_path solo puede apuntar a su propia carpeta'
);
select throws_ok(
  format($$ insert into public.candidato_contacto (candidato_id, celular) values (%L, '123') $$, :'ana'),
  '23514', null, 'el celular debe tener 10 dígitos'
);
select lives_ok(
  format($$ insert into public.candidato_contacto (candidato_id, celular) values (%L, '5522222222') $$, :'ana'),
  'guarda su celular'
);
select results_eq(
  'select celular from public.candidato_contacto', $$ values ('5522222222') $$, 'y no lee el de otro candidato'
);
select throws_ok(
  format($$ insert into public.candidato_contacto (candidato_id, celular) values (%L, '5533333333') $$, :'luis'),
  '42501', null, 'ni agrega uno a nombre de otro'
);
select throws_ok(
  $$ update public.candidatos set sueldo_min = 20000, sueldo_max = 10000 $$,
  '23514', null, 'el sueldo mínimo no supera al máximo'
);
select throws_ok(
  $$ update public.candidatos set turnos = '{madrugada}' $$,
  '23514', null, 'solo turnos del catálogo'
);
select throws_ok(
  $$ update public.candidatos set habilidades = '{Excel,excel}' $$,
  '23514', null, 'sin habilidades repetidas'
);

-- Hijas: escribe las suyas, no las de otro.
select lives_ok(
  format($$ insert into public.experiencias (candidato_id, puesto, empresa, inicio)
            values (%L, 'Enfermera', 'Hospital Ficticio', '2023-01-01') $$, :'ana'),
  'agrega su experiencia'
);
select throws_ok(
  format($$ insert into public.experiencias (candidato_id, puesto, empresa, inicio)
            values (%L, 'Falsa', 'Inventada', '2023-01-01') $$, :'luis'),
  '42501', null, 'no agrega experiencia a otro candidato'
);
select throws_ok(
  format($$ insert into public.formaciones (candidato_id, grado, escuela)
            values (%L, 'licenciatura', 'Falsa') $$, :'luis'),
  '42501', null, 'no agrega formación a otro candidato'
);
select throws_ok(
  format($$ insert into public.certificaciones (candidato_id, nombre)
            values (%L, 'Falsa') $$, :'luis'),
  '42501', null, 'no agrega certificación a otro candidato'
);
select is_empty('select 1 from public.experiencias where candidato_id <> auth.uid()',
  'no ve experiencias ajenas');
select is_empty('select 1 from public.formaciones', 'no ve formaciones ajenas');
select is_empty('select 1 from public.certificaciones', 'no ve certificaciones ajenas');

-- Editar o borrar lo de otro no afecta ningún renglón.
update public.experiencias set puesto = 'Hackeado' where candidato_id = :'luis';
delete from public.formaciones where candidato_id = :'luis';
update public.candidato_contacto set celular = '5599999999' where candidato_id = :'luis';
select pruebas.salir();

select is((select puesto from public.experiencias where candidato_id = :'luis'), 'Cocinero',
  'no edita experiencias ajenas');
select is((select count(*)::int from public.formaciones where candidato_id = :'luis'), 1,
  'no borra formaciones ajenas');
select is((select celular from public.candidato_contacto where candidato_id = :'luis'), '5511111111',
  'no edita el celular de otro');

---------------------------------------------------------------------------------------------------
-- Empresa, admin y rol equivocado
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'beto', 'empresa');
select is_empty('select 1 from public.candidatos', 'la empresa no ve candidatos (aún sin postulación)');
select is_empty('select 1 from public.experiencias', 'la empresa no ve experiencias');
select pruebas.salir();

-- Un token que dice "candidato" no basta si el perfil es de empresa.
select pruebas.entrar_como(:'beto', 'candidato');
select throws_ok(
  format($$ insert into public.candidatos (perfil_id) values (%L) $$, :'beto'),
  '23514', null, 'una cuenta de empresa no puede tener renglón de candidato'
);
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is_empty('select 1 from public.candidatos', 'admin sin segundo factor no ve candidatos');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.candidatos where perfil_id in (:'ana', :'luis')), 2,
  'admin con segundo factor ve candidatos');
select pruebas.salir();

select * from finish();
rollback;
