-- Datos semilla de la Parte A. Solo datos ficticios y solo para local (`supabase db reset`).
-- Las fotos son caras generadas con IA (supabase/seed/LEEME-fotos-candidatos.md); se suben con
-- `supabase start` y `supabase db reset` (solas, no hace falta otro comando).
--
-- Contraseña de todas las cuentas: prueba-inarimex-local
--   candidata@prueba.test   Ana, enfermera, CV completo y bien lleno, con foto: para enseñar un CV final
--   carlos@prueba.test      Carlos, cocinero, CV completo y con foto
--   lucia@prueba.test       Lucía, maestra de primaria, CV completo y con foto
--   diego@prueba.test       Diego, primer empleo (sin experiencia), CV completo y con foto
--   nueva@prueba.test       Sofía, cuenta recién creada sin CV: para ver la bienvenida guiada
-- Los tres completos sirven a la Parte B como postulantes y base de talentos.

---------------------------------------------------------------------------------------------------
-- Ana (cuenta creada en 00_plataforma.sql): CV completo y bien lleno, para enseñar a Luis cómo
-- queda un CV de verdad (demo del 11 de diciembre).
---------------------------------------------------------------------------------------------------
update public.perfiles
   set nombre = 'Ana Prueba López'
 where id = '11111111-1111-4111-8111-111111111111';

insert into public.candidatos (
  perfil_id, municipio, sector, puesto_deseado, sin_experiencia, sueldo_min, sueldo_max,
  turnos, disponibilidad, traslado_min, habilidades, idiomas, resumen, diseno, foto_path
) values (
  '11111111-1111-4111-8111-111111111111', 'Metepec', 'salud', 'Enfermera general',
  false, 14000, 17000, '{matutino,mixto}', '15_dias', 30,
  '{"Toma de signos vitales","Curaciones","Administración de medicamentos","Manejo de expediente clínico","Atención a pacientes pediátricos","Trabajo en equipo"}',
  '{"Inglés intermedio"}',
  'Enfermera general con 6 años de experiencia en hospital y clínica. Me especializo en urgencias y atención pediátrica. Trato cálido con pacientes y familias, y orden en el expediente clínico.',
  'moderno', '11111111-1111-4111-8111-111111111111/foto.webp'
);

insert into public.experiencias (candidato_id, puesto, empresa, inicio, fin, actividades)
values
  ('11111111-1111-4111-8111-111111111111', 'Enfermera de urgencias', 'Hospital Ficticio del Valle',
   date '2022-03-01', null,
   'Triage y atención de pacientes en urgencias, administración de medicamentos, curaciones y apoyo en procedimientos. Turnos de 12 horas en un área de 20 camas.'),
  ('11111111-1111-4111-8111-111111111111', 'Enfermera general', 'Clínica Ejemplo Metepec',
   date '2019-06-01', date '2022-02-28',
   'Atención en consulta externa y hospitalización, toma de signos vitales, vacunación y registro en expediente clínico.'),
  ('11111111-1111-4111-8111-111111111111', 'Pasante de enfermería', 'Centro de Salud Ficticio de Toluca',
   date '2018-08-01', date '2019-05-31',
   'Servicio social en atención primaria: control de niño sano, campañas de vacunación y pláticas de salud.');

---------------------------------------------------------------------------------------------------
-- Candidatos con CV completo
---------------------------------------------------------------------------------------------------
do $$
declare
  cuenta record;
begin
  for cuenta in
    select * from (values
      ('44444444-4444-4444-8444-444444444444'::uuid, 'carlos@prueba.test', 'Carlos Prueba Méndez'),
      ('55555555-5555-4555-8555-555555555555'::uuid, 'lucia@prueba.test', 'Lucía Prueba Ramírez'),
      ('66666666-6666-4666-8666-666666666666'::uuid, 'diego@prueba.test', 'Diego Prueba Torres')
    ) as c (id, correo, nombre)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', cuenta.id, 'authenticated', 'authenticated',
      cuenta.correo, extensions.crypt('prueba-inarimex-local', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', 'candidato'),
      jsonb_build_object('nombre', cuenta.nombre), now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), cuenta.id, cuenta.id::text, 'email',
      jsonb_build_object('sub', cuenta.id::text, 'email', cuenta.correo, 'email_verified', true),
      now(), now(), now()
    );
  end loop;
end;
$$;

-- El perfil lo crea el disparador de C con el nombre de user_metadata; se asegura por si acaso.
update public.perfiles set nombre = 'Carlos Prueba Méndez' where id = '44444444-4444-4444-8444-444444444444';
update public.perfiles set nombre = 'Lucía Prueba Ramírez' where id = '55555555-5555-4555-8555-555555555555';
update public.perfiles set nombre = 'Diego Prueba Torres' where id = '66666666-6666-4666-8666-666666666666';

insert into public.candidatos (
  perfil_id, municipio, sector, puesto_deseado, sin_experiencia, sueldo_min, sueldo_max,
  turnos, disponibilidad, traslado_min, habilidades, idiomas, resumen, diseno
) values
  ('44444444-4444-4444-8444-444444444444', 'Toluca', 'restaurantes', 'Cocinero de línea',
   false, 11000, 14000, '{vespertino,fines_de_semana}', 'inmediata', 30,
   '{Parrilla,"Manejo de inventario","Cocina mexicana"}', '{}',
   'Cocinero con 6 años en cocina de línea. Rápido en hora pico y ordenado con el inventario.', 'moderno'),
  ('55555555-5555-4555-8555-555555555555', 'Coyoacán', 'escuelas', 'Maestra de primaria',
   false, 13000, 16000, '{matutino}', '15_dias', 45,
   '{"Planeación didáctica","Manejo de grupo","Google Classroom"}', '{"Inglés intermedio"}',
   'Maestra de primaria con 8 años frente a grupo. Me gusta trabajar por proyectos.', 'clasico'),
  ('66666666-6666-4666-8666-666666666666', 'Iztapalapa', 'restaurantes', 'Mesero',
   true, 8000, 10000, '{vespertino,nocturno,fines_de_semana}', 'inmediata', 30,
   '{"Atención al cliente","Trabajo en equipo"}', '{}',
   'Busco mi primer empleo. Soy puntual y aprendo rápido.', 'compacto');

insert into public.candidato_contacto (candidato_id, celular) values
  ('11111111-1111-4111-8111-111111111111', '5500000001'),
  ('44444444-4444-4444-8444-444444444444', '5500000004'),
  ('55555555-5555-4555-8555-555555555555', '5500000005'),
  ('66666666-6666-4666-8666-666666666666', '5500000006');

-- Lo propio de su sector (D-134). Diego no lo ha llenado: es opcional.
update public.candidatos set campos_sector = '{"guardias": true, "esquemaGuardia": ["12x36"], "area": ["urgencias", "hospitalizacion"]}'
 where perfil_id = '11111111-1111-4111-8111-111111111111';
update public.candidatos set campos_sector = '{"apertura": false, "cierre": true, "turnoPartido": true, "area": ["cocina"]}'
 where perfil_id = '44444444-4444-4444-8444-444444444444';
update public.candidatos set campos_sector = '{"nivel": ["primaria"], "materia": ["Matemáticas", "Español"], "horasLibres": 25}'
 where perfil_id = '55555555-5555-4555-8555-555555555555';

-- Dónde vive Ana (RF-108, D-132). Los demás no lo han llenado: es opcional.
insert into public.candidato_ubicacion (candidato_id, codigo_postal, colonia) values
  ('11111111-1111-4111-8111-111111111111', '52140', 'Colonia Ficticia');

-- Fotos generadas con IA (supabase/seed/fotos-candidatos/<id>/foto.webp).
update public.candidatos
   set foto_path = perfil_id::text || '/foto.webp'
 where perfil_id in (
   '44444444-4444-4444-8444-444444444444',
   '55555555-5555-4555-8555-555555555555',
   '66666666-6666-4666-8666-666666666666'
 );

insert into public.experiencias (candidato_id, puesto, empresa, inicio, fin, actividades) values
  ('44444444-4444-4444-8444-444444444444', 'Cocinero de línea', 'Restaurante Ficticio La Hacienda',
   date '2021-06-01', null, 'Estación de parrilla y preparación de salsas para 200 cubiertos diarios.'),
  ('44444444-4444-4444-8444-444444444444', 'Ayudante de cocina', 'Fonda Ejemplo',
   date '2018-02-01', date '2021-05-31', 'Preparación de insumos y limpieza de estación.'),
  ('55555555-5555-4555-8555-555555555555', 'Maestra de 4.º grado', 'Escuela Primaria Ficticia',
   date '2017-08-01', null, 'Grupo de 32 alumnos, planeación por proyectos y juntas con padres.');

insert into public.formaciones (candidato_id, grado, escuela, carrera, inicio, fin, en_curso, cedula) values
  ('11111111-1111-4111-8111-111111111111', 'licenciatura', 'Universidad Ejemplo del Estado', 'Enfermería',
   2014, 2018, false, '1234567'),
  ('44444444-4444-4444-8444-444444444444', 'tecnico', 'Instituto Gastronómico Ficticio', 'Cocina',
   2016, 2018, false, null),
  ('55555555-5555-4555-8555-555555555555', 'licenciatura', 'Escuela Normal Ejemplo', 'Educación Primaria',
   2012, 2016, false, null),
  ('66666666-6666-4666-8666-666666666666', 'preparatoria', 'Preparatoria Ficticia 5', null,
   2021, 2024, false, null);

insert into public.certificaciones (candidato_id, nombre, emisor, anio) values
  ('11111111-1111-4111-8111-111111111111', 'Soporte vital básico (BLS)', 'Asociación Ficticia de Cardiología', 2024),
  ('11111111-1111-4111-8111-111111111111', 'Manejo de RPBI', 'Instituto Ficticio de Salud', 2023),
  ('11111111-1111-4111-8111-111111111111', 'Primeros auxilios pediátricos', 'Cruz Ficticia', 2022),
  ('44444444-4444-4444-8444-444444444444', 'Manejo higiénico de alimentos', null, 2022),
  ('55555555-5555-4555-8555-555555555555', 'Certificación docente', null, 2019);

---------------------------------------------------------------------------------------------------
-- Cuenta nueva, sin CV: para enseñar la bienvenida del primer inicio (nueva@prueba.test).
---------------------------------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', '77777777-7777-4777-8777-777777777777', 'authenticated',
  'authenticated', 'nueva@prueba.test',
  extensions.crypt('prueba-inarimex-local', extensions.gen_salt('bf')), now(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', 'candidato'),
  jsonb_build_object('nombre', 'Sofía Prueba Nava'), now(), now(), '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(), '77777777-7777-4777-8777-777777777777', '77777777-7777-4777-8777-777777777777',
  'email',
  jsonb_build_object('sub', '77777777-7777-4777-8777-777777777777', 'email', 'nueva@prueba.test', 'email_verified', true),
  now(), now(), now()
);

update public.perfiles set nombre = 'Sofía Prueba Nava' where id = '77777777-7777-4777-8777-777777777777';
