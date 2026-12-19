-- Parte B · RLS de empresas, miembros y vacantes (matriz 6.1) y ciclo de vida (RF-22).
-- `supabase test db` corre con la semilla cargada: los conteos se limitan a los ids de esta prueba.
begin;
\ir _apoyo.psql
select plan(46);

select pruebas.crear_usuario('duena@pgtap.test', 'empresa') as duena \gset
select pruebas.crear_usuario('otra@pgtap.test', 'empresa') as otra \gset
select pruebas.crear_usuario('nueva@pgtap.test', 'empresa') as nueva \gset
select pruebas.crear_usuario('cand@pgtap.test', 'candidato') as cand \gset
select pruebas.crear_usuario('admin@pgtap.test', 'admin') as admin \gset

-- Renglones de partida (como postgres, sin RLS). "Ajena" es de otra; la de "duena" la crea ella.
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'Empresa Ajena Ficticia', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id, celular)
values ('aaaaaaaa-0000-4000-8000-000000000001', :'otra', '5512345678');
insert into public.vacantes (id, organizacion_id, titulo, sector) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Borrador ajeno', 'salud');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio, estado
) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Publicada ajena', 'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta',
   'Toluca', 'publicada');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio, estado,
  publicada_en, vence_en
) values
  ('bbbbbbbb-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Vencida ajena', 'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta',
   'Toluca', 'publicada', now() - interval '40 days', now() - interval '10 days');

select is(
  (select slug from public.vacantes where id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  'publicada-ajena-toluca-000002',
  'la base pone el slug al publicar'
);

---------------------------------------------------------------------------------------------------
-- La dueña crea su empresa y sus vacantes
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');

select lives_ok(
  $$ insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
     values ('aaaaaaaa-0000-4000-8000-000000000002', 'Clínica Propia Ficticia', 'clinica_hospital',
             'salud', 'Metepec') $$,
  'una cuenta de empresa crea su empresa'
);
select results_eq(
  'select perfil_id, rol from public.miembros',
  format($$ values (%L::uuid, 'dueno') $$, :'duena'),
  'queda como dueña y solo ve su propio renglón de miembro'
);
select throws_ok(
  $$ insert into public.organizaciones (nombre_comercial, tipo, sector, municipio)
     values ('Segunda Empresa', 'pyme', 'salud', 'Metepec') $$,
  '42501', null, 'no crea una segunda empresa'
);
select results_eq(
  'select id from public.organizaciones',
  $$ values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid) $$,
  'solo ve su empresa (la ajena no tiene relación con ella)'
);
select lives_ok(
  $$ update public.organizaciones set descripcion = 'Clínica de prueba en Metepec.' $$,
  'edita el perfil de su empresa'
);
select throws_ok(
  $$ update public.organizaciones set estado_verificacion = 'verificada' $$,
  '42501', null, 'no se marca como verificada'
);
select lives_ok(
  $$ update public.miembros set puesto = 'Directora', celular = '5587654321' $$,
  'edita su puesto y su celular'
);
select throws_ok(
  format($$ insert into public.miembros (organizacion_id, perfil_id)
            values ('aaaaaaaa-0000-4000-8000-000000000001', %L) $$, :'duena'),
  '42501', null, 'no se agrega como miembro de otra empresa'
);

-- Vacantes
select lives_ok(
  $$ insert into public.vacantes (id, organizacion_id, titulo, sector)
     values ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002',
             'Enfermera general', 'salud') $$,
  'crea un borrador en su empresa'
);
select throws_ok(
  $$ insert into public.vacantes (organizacion_id, titulo, sector)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 'Vacante intrusa', 'salud') $$,
  '42501', null, 'no crea vacantes en otra empresa'
);
select throws_ok(
  $$ update public.vacantes set estado = 'publicada'
      where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '23514', null, 'un borrador incompleto no se publica'
);
select throws_ok(
  $$ update public.vacantes set publicada_en = now() - interval '1 day'
      where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '42501', null, 'las fechas de publicación no las pone la empresa'
);
select throws_ok(
  $$ update public.vacantes set slug = 'mi-slug' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '42501', null, 'el slug no lo pone la empresa'
);
select lives_ok(
  $$ update public.vacantes
        set descripcion = repeat('Atención a pacientes en piso. ', 3), sueldo_min = 14000,
            sueldo_max = 17000, turno = 'matutino', contrato = 'planta', municipio = 'Metepec',
            prestaciones = '{de_ley}', plazas = 60
      where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  'completa su borrador'
);
select throws_ok(
  $$ update public.vacantes set estado = 'cerrada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '23514', null, 'un borrador no pasa directo a cerrada'
);
select throws_ok(
  $$ update public.vacantes set estado = 'publicada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '23514', 'La empresa todavía no está verificada', 'nadie publica sin estar verificado (RN-27)'
);
select pruebas.salir();
update public.organizaciones set estado_verificacion = 'en_revision' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
update public.organizaciones set estado_verificacion = 'verificada' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
update public.sucursales set estado_verificacion = 'verificada' where organizacion_id = 'aaaaaaaa-0000-4000-8000-000000000002';
select pruebas.entrar_como(:'duena', 'empresa');
select throws_ok(
  $$ update public.vacantes set estado = 'publicada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '23514', 'La empresa no tiene un plan activo', 'verificada pero sin plan, tampoco publica'
);
select pruebas.salir();
update public.organizacion_plan set estado = 'prueba', vence_en = now() + interval '30 days'
 where organizacion_id = 'aaaaaaaa-0000-4000-8000-000000000002';
select pruebas.entrar_como(:'duena', 'empresa');
update public.vacantes set estado = 'publicada' where id = 'cccccccc-0000-4000-8000-000000000001';
select is(
  (select estado from public.vacantes where id = 'cccccccc-0000-4000-8000-000000000001'),
  'en_revision',
  'con más de 50 plazas va a revisión de Luis'
);
select throws_ok(
  $$ update public.vacantes set estado = 'publicada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  '23514', null, 'la empresa no se aprueba sola'
);
select results_eq(
  'select id from public.vacantes',
  $$ values ('cccccccc-0000-4000-8000-000000000001'::uuid) $$,
  'solo ve sus vacantes (ni borradores ni publicadas de otra)'
);

-- Tocar lo ajeno no afecta ningún renglón.
update public.vacantes set titulo = 'Hackeada' where organizacion_id = 'aaaaaaaa-0000-4000-8000-000000000001';
delete from public.vacantes where id = 'bbbbbbbb-0000-4000-8000-000000000001';
update public.organizaciones set nombre_comercial = 'Hackeada' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select pruebas.salir();

select is((select titulo from public.vacantes where id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  'Publicada ajena', 'no edita vacantes ajenas');
select is((select count(*)::int from public.vacantes where id = 'bbbbbbbb-0000-4000-8000-000000000001'),
  1, 'no borra vacantes ajenas');
select is((select nombre_comercial from public.organizaciones where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'Empresa Ajena Ficticia', 'no edita empresas ajenas');

---------------------------------------------------------------------------------------------------
-- Administrador: sin segundo factor no ve nada; con él aprueba la vacante en revisión
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is_empty('select 1 from public.vacantes', 'admin sin segundo factor no ve vacantes');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.vacantes where id::text ~ '^(bbbbbbbb|cccccccc)'), 4,
  'admin con segundo factor ve todas');
select is((select count(*)::int from public.miembros where perfil_id in (:'duena', :'otra')), 2,
  'admin ve los miembros');
select lives_ok(
  $$ update public.vacantes set estado = 'publicada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  'admin aprueba la vacante en revisión'
);
select pruebas.salir();

select is(
  (select (estado, vence_en - publicada_en, slug)::text from public.vacantes
    where id = 'cccccccc-0000-4000-8000-000000000001'),
  '(publicada,"30 days",enfermera-general-metepec-000001)',
  'al aprobarse queda publicada 30 días con su slug (RN-07)'
);

---------------------------------------------------------------------------------------------------
-- Ciclo de vida de una vacante ya publicada
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');
select lives_ok(
  $$ update public.vacantes set estado = 'pausada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  'pausa su vacante'
);
select lives_ok(
  $$ update public.vacantes set estado = 'publicada' where id = 'cccccccc-0000-4000-8000-000000000001' $$,
  'la reactiva mientras no venza'
);
select lives_ok(
  $$ insert into public.vacantes (
       id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio, estado,
       prestaciones
     ) values ('cccccccc-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000002',
       'Camillero', 'salud', repeat('Traslado de pacientes. ', 3), 10800, 12000, 'nocturno',
       'planta', 'Metepec', 'publicada', '{de_ley}') $$,
  'crea y publica de un jalón'
);
select is(
  (select estado from public.vacantes where id = 'cccccccc-0000-4000-8000-000000000002'),
  'publicada',
  'verificada y con plan, se publica sin revisión'
);
delete from public.vacantes where id = 'cccccccc-0000-4000-8000-000000000002';
select is((select count(*)::int from public.vacantes where id = 'cccccccc-0000-4000-8000-000000000002'),
  1, 'una vacante publicada no se borra: se cierra');
select lives_ok(
  $$ update public.vacantes set estado = 'cerrada' where id = 'cccccccc-0000-4000-8000-000000000002' $$,
  'la cierra'
);
select pruebas.salir();
select isnt((select cerrada_en from public.vacantes where id = 'cccccccc-0000-4000-8000-000000000002'),
  null, 'cerrar deja la fecha de cierre');

---------------------------------------------------------------------------------------------------
-- Candidato: lee solo lo publicado y vigente, nunca escribe
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'cand', 'candidato');
select results_eq(
  $$ select id from public.vacantes where id::text ~ '^(bbbbbbbb|cccccccc)' order by id $$,
  $$ values ('bbbbbbbb-0000-4000-8000-000000000002'::uuid), ('cccccccc-0000-4000-8000-000000000001'::uuid) $$,
  've solo vacantes publicadas y vigentes (ni borradores, ni revisión, ni vencidas, ni cerradas)'
);
select is(
  (select count(*)::int from public.organizaciones where id::text like 'aaaaaaaa%'), 2,
  've las empresas que tienen vacante publicada'
);
select is_empty('select 1 from public.miembros', 'no ve los datos de contacto de las empresas');
select throws_ok(
  $$ insert into public.vacantes (organizacion_id, titulo, sector)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 'Vacante falsa', 'salud') $$,
  '42501', null, 'el candidato no crea vacantes'
);
select throws_ok(
  $$ insert into public.organizaciones (nombre_comercial, tipo, sector, municipio)
     values ('Empresa falsa', 'pyme', 'salud', 'Toluca') $$,
  '42501', null, 'el candidato no crea empresas'
);
update public.vacantes set titulo = 'Hackeada';
select pruebas.salir();
select is((select count(*)::int from public.vacantes where titulo = 'Hackeada'), 0,
  'el candidato no edita vacantes');

---------------------------------------------------------------------------------------------------
-- Otros intentos
---------------------------------------------------------------------------------------------------
-- Un token que dice "empresa" no basta si el perfil es de candidato.
select pruebas.entrar_como(:'cand', 'empresa');
select throws_ok(
  $$ insert into public.organizaciones (nombre_comercial, tipo, sector, municipio)
     values ('Empresa falsa', 'pyme', 'salud', 'Toluca') $$,
  '23514', null, 'una cuenta de candidato no puede ser dueña de una empresa'
);
select pruebas.salir();

-- Una cuenta de empresa sin empresa no ve nada de otras.
select pruebas.entrar_como(:'nueva', 'empresa');
select is_empty('select 1 from public.organizaciones', 'una cuenta nueva no ve empresas');
select is_empty('select 1 from public.vacantes', 'una cuenta nueva no ve vacantes');
select throws_ok(
  $$ insert into public.vacantes (organizacion_id, titulo, sector)
     values ('aaaaaaaa-0000-4000-8000-000000000002', 'Vacante intrusa', 'salud') $$,
  '42501', null, 'sin empresa no crea vacantes'
);
select pruebas.salir();

select * from finish();
rollback;
