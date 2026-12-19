-- Datos semilla de la Parte B. Solo datos ficticios y solo para local (`supabase db reset`).
-- Ninguna empresa ni persona es real: todos los nombres llevan "Ficticia", "Ejemplo" o "Prueba".
--
-- Contraseña de todas las cuentas: prueba-inarimex-local
--   empresa@prueba.test         Laura, Clínica Ficticia Santa Lucía (salud, Metepec). Cuenta de la demo:
--                               2 vacantes publicadas, 1 pausada y 1 borrador
--   hospital@prueba.test        Hospital Ejemplo del Sur (salud, Coyoacán)
--   fonda@prueba.test           Fonda Ficticia La Esquina (restaurantes, Toluca)
--   restaurante@prueba.test     Restaurante Ejemplo Reforma (restaurantes, Cuauhtémoc)
--   colegio@prueba.test         Colegio Ficticio Bosques (escuelas, Coyoacán)
--   empresa-nueva@prueba.test   Mario, cuenta de empresa sin empresa: para enseñar el primer ingreso
--                               y que no publica hasta quedar verificada (RN-27)
--   Las de una organización con sucursales y la de una empresa en revisión: 40_organizacion.sql
--
-- Las 10 vacantes publicadas cubren los tres sectores y le quedan a los candidatos de la semilla de A:
--   Ana (enfermera, Metepec) · Carlos (cocinero, Toluca) · Lucía (maestra, Coyoacán) · Diego (mesero).
-- Las fechas son relativas a hoy para que la demo siempre se vea al día (una vence en 3 días).

---------------------------------------------------------------------------------------------------
-- Cuentas (empresa@prueba.test ya existe en 00_plataforma.sql)
---------------------------------------------------------------------------------------------------
do $$
declare
  cuenta record;
begin
  for cuenta in
    select * from (values
      ('e0000000-0000-4000-8000-000000000002'::uuid, 'hospital@prueba.test', 'Jorge Prueba Salas'),
      ('e0000000-0000-4000-8000-000000000003'::uuid, 'fonda@prueba.test', 'Rosa Prueba Vega'),
      ('e0000000-0000-4000-8000-000000000004'::uuid, 'restaurante@prueba.test', 'Iván Prueba Cruz'),
      ('e0000000-0000-4000-8000-000000000005'::uuid, 'colegio@prueba.test', 'Marta Prueba Ortiz'),
      ('e0000000-0000-4000-8000-000000000006'::uuid, 'empresa-nueva@prueba.test', 'Mario Prueba Ruiz')
    ) as c (id, correo, nombre)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', cuenta.id, 'authenticated', 'authenticated',
      cuenta.correo, extensions.crypt('prueba-inarimex-local', extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', 'empresa'),
      jsonb_build_object('nombre', cuenta.nombre), now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), cuenta.id, cuenta.id::text, 'email',
      jsonb_build_object('sub', cuenta.id::text, 'email', cuenta.correo, 'email_verified', true),
      now(), now(), now()
    );

    -- El perfil lo crea el disparador de C; se asegura el nombre por si acaso.
    update public.perfiles set nombre = cuenta.nombre where id = cuenta.id;
  end loop;
end;
$$;

update public.perfiles set nombre = 'Laura Prueba Gómez'
 where id = '22222222-2222-4222-8222-222222222222';

---------------------------------------------------------------------------------------------------
-- Empresas verificadas y sus dueños. La base crea sola la primera sucursal de cada una.
---------------------------------------------------------------------------------------------------
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, descripcion, estado_verificacion) values
  ('e1000000-0000-4000-8000-000000000001', 'Clínica Ficticia Santa Lucía', 'clinica_hospital', 'salud',
   'Metepec',
   'Clínica de segundo nivel con urgencias, hospitalización y consulta externa. Equipo de 40 personas.',
   'verificada'),
  ('e1000000-0000-4000-8000-000000000002', 'Hospital Ejemplo del Sur', 'clinica_hospital', 'salud',
   'Coyoacán',
   'Hospital general con laboratorio propio y servicio las 24 horas.',
   'verificada'),
  ('e1000000-0000-4000-8000-000000000003', 'Fonda Ficticia La Esquina', 'pyme', 'restaurantes',
   'Toluca',
   'Fonda familiar de comida mexicana: desayunos, comida corrida y antojitos.',
   'verificada'),
  ('e1000000-0000-4000-8000-000000000004', 'Restaurante Ejemplo Reforma', 'cadena', 'restaurantes',
   'Cuauhtémoc',
   'Restaurante de cocina mexicana contemporánea con tres sucursales en la ciudad.',
   'verificada'),
  ('e1000000-0000-4000-8000-000000000005', 'Colegio Ficticio Bosques', 'escuela', 'escuelas',
   'Coyoacán',
   'Escuela particular de preescolar, primaria y secundaria con enfoque en proyectos.',
   'verificada');

insert into public.miembros (organizacion_id, perfil_id, rol, puesto, celular) values
  ('e1000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'dueno',
   'Coordinadora de recursos humanos', '5500000101'),
  ('e1000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000002', 'dueno',
   'Jefe de personal', '5500000102'),
  ('e1000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000003', 'dueno',
   'Dueña', '5500000103'),
  ('e1000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000004', 'dueno',
   'Gerente de sucursal', '5500000104'),
  ('e1000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000005', 'dueno',
   'Directora administrativa', '5500000105');

-- Domicilio de su único local y prueba gratis activa, para que puedan publicar (RN-27, RN-28).
update public.sucursales s
   set domicilio = d.domicilio, cp = d.cp
  from (values
    ('e1000000-0000-4000-8000-000000000001'::uuid, 'Calle Ficticia 101, Centro', '52140'),
    ('e1000000-0000-4000-8000-000000000002', 'Avenida Ejemplo 202, Coyoacán', '04000'),
    ('e1000000-0000-4000-8000-000000000003', 'Calle Prueba 303, Centro', '50000'),
    ('e1000000-0000-4000-8000-000000000004', 'Paseo Ejemplo 404, Juárez', '06600'),
    ('e1000000-0000-4000-8000-000000000005', 'Calle Bosque Ficticio 505, Coyoacán', '04100')
  ) as d (organizacion_id, domicilio, cp)
 where s.organizacion_id = d.organizacion_id;

update public.organizacion_plan set estado = 'prueba', vence_en = now() + interval '30 days'
 where organizacion_id in (select id from public.organizaciones where estado_verificacion = 'verificada');

---------------------------------------------------------------------------------------------------
-- 10 vacantes publicadas (4 de salud, 3 de restaurantes, 3 de escuelas)
---------------------------------------------------------------------------------------------------
insert into public.vacantes (
  id, organizacion_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno, horario,
  contrato, prestaciones, municipio, direccion, mostrar_direccion, escolaridad_min,
  experiencia_min_meses, habilidades, pide_video, pregunta_video, estado, publicada_en
) values
  -- Salud ------------------------------------------------------------------------------------------
  ('e2000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001',
   'Enfermera o enfermero general', 'salud', 'Hospitalización', 2,
   'Buscamos personal de enfermería para el área de hospitalización. Te encargarás de la toma de signos vitales, la administración de medicamentos, las curaciones y el registro en el expediente clínico. Trabajarás con un equipo de 8 personas por turno.',
   15000, 18000, 'matutino', 'Lunes a viernes de 7:00 a 15:00', 'planta',
   '{de_ley,uniforme,capacitacion}', 'Metepec', null, false, 'licenciatura', 24,
   '{"Toma de signos vitales","Curaciones","Expediente clínico"}', false, null,
   'publicada', now() - interval '1 day'),

  ('e2000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000001',
   'Auxiliar de enfermería', 'salud', 'Urgencias', 1,
   'Apoyarás al personal de enfermería en urgencias: preparación de material, traslado de pacientes dentro de la clínica y registro de insumos. Ideal si estás terminando tu carrera técnica.',
   10800, 12500, 'vespertino', 'Lunes a viernes de 14:00 a 21:00', 'planta',
   '{de_ley,uniforme}', 'Metepec', null, false, 'tecnico', 12,
   '{"Primeros auxilios","Trabajo en equipo"}', true,
   '¿Cómo tranquilizas a un paciente que tiene miedo?',
   'publicada', now() - interval '27 days'),

  ('e2000000-0000-4000-8000-000000000003', 'e1000000-0000-4000-8000-000000000002',
   'Recepcionista de consulta externa', 'salud', 'Consulta externa', 1,
   'Recibirás a pacientes, agendarás citas en el sistema, cobrarás consultas y darás informes por teléfono. Buscamos trato amable y orden con la agenda.',
   10800, 12000, 'mixto', 'Rol de turnos de 8 horas, un fin de semana al mes', 'planta',
   '{de_ley,vales}', 'Coyoacán', null, false, 'preparatoria', 6,
   '{"Atención al cliente","Manejo de agenda","Caja"}', false, null,
   'publicada', now() - interval '3 days'),

  ('e2000000-0000-4000-8000-000000000004', 'e1000000-0000-4000-8000-000000000002',
   'Químico de laboratorio clínico', 'salud', 'Laboratorio', 1,
   'Procesarás muestras de química clínica, hematología y uroanálisis, con control de calidad diario. Turno nocturno con descanso de 2 días a la semana.',
   16000, 19000, 'nocturno', 'Domingo a jueves de 21:00 a 7:00', 'planta',
   '{superiores,vales,seguro_gastos_medicos}', 'Coyoacán', null, false, 'licenciatura', 24,
   '{"Química clínica","Hematología","Control de calidad"}', false, null,
   'publicada', now() - interval '8 days'),

  -- Restaurantes -----------------------------------------------------------------------------------
  ('e2000000-0000-4000-8000-000000000005', 'e1000000-0000-4000-8000-000000000003',
   'Cocinero o cocinera de línea', 'restaurantes', 'Cocina', 1,
   'Prepararás los platillos de la carta en hora pico (parrilla y guisos), cuidarás el orden de tu estación y apoyarás con el inventario de la semana.',
   11500, 14000, 'vespertino', 'Martes a domingo de 13:00 a 21:00', 'planta',
   '{de_ley,comedor,uniforme}', 'Toluca', null, false, 'secundaria', 12,
   '{Parrilla,"Cocina mexicana","Manejo de inventario"}', false, null,
   'publicada', now() - interval '2 days'),

  ('e2000000-0000-4000-8000-000000000006', 'e1000000-0000-4000-8000-000000000004',
   'Mesero o mesera', 'restaurantes', 'Salón', 3,
   'Atenderás mesas en el salón: tomar órdenes, recomendar platillos y cobrar. No necesitas experiencia: te capacitamos la primera semana. Además del sueldo, recibes propinas.',
   10800, 12000, 'vespertino', 'Miércoles a domingo de 14:00 a 22:00', 'planta',
   '{de_ley,comedor,uniforme,capacitacion}', 'Cuauhtémoc', null, false, 'secundaria', 0,
   '{"Atención al cliente","Trabajo en equipo"}', false, null,
   'publicada', now() - interval '4 hours'),

  ('e2000000-0000-4000-8000-000000000007', 'e1000000-0000-4000-8000-000000000003',
   'Ayudante de cocina para fines de semana', 'restaurantes', 'Cocina', 1,
   'Ayudarás a preparar ingredientes, lavar loza y mantener limpia la cocina los sábados y domingos. Buen trabajo para estudiantes.',
   7500, 8500, 'fines_de_semana', 'Sábado y domingo de 8:00 a 17:00', 'temporal',
   '{de_ley,comedor}', 'Toluca', null, false, null, 0,
   '{"Limpieza","Trabajo en equipo"}', true,
   'Cuéntanos por qué te interesa trabajar en una cocina.',
   'publicada', now() - interval '6 days'),

  -- Escuelas ---------------------------------------------------------------------------------------
  ('e2000000-0000-4000-8000-000000000008', 'e1000000-0000-4000-8000-000000000005',
   'Maestra o maestro de primaria', 'escuelas', 'Primaria', 1,
   'Grupo de tercero de primaria (24 alumnos). Planearás por proyectos, darás seguimiento a cada alumno y te reunirás con las familias cada bimestre.',
   14000, 16500, 'matutino', 'Lunes a viernes de 7:30 a 14:30', 'planta',
   '{de_ley,superiores,capacitacion}', 'Coyoacán', null, false, 'licenciatura', 24,
   '{"Planeación didáctica","Manejo de grupo"}', true,
   '¿Cómo manejas a un grupo inquieto después del recreo?',
   'publicada', now() - interval '12 hours'),

  ('e2000000-0000-4000-8000-000000000009', 'e1000000-0000-4000-8000-000000000005',
   'Maestra o maestro de inglés para secundaria', 'escuelas', 'Secundaria', 1,
   'Darás clases de inglés a los tres grados de secundaria con el libro del colegio. Buscamos nivel B2 o mayor y ganas de usar juegos y proyectos en clase.',
   13000, 15000, 'matutino', 'Lunes a viernes de 7:00 a 14:00', 'planta',
   '{de_ley,capacitacion}', 'Coyoacán', null, false, 'licenciatura', 12,
   '{"Inglés avanzado","Planeación didáctica"}', false, null,
   'publicada', now() - interval '10 days'),

  ('e2000000-0000-4000-8000-000000000010', 'e1000000-0000-4000-8000-000000000005',
   'Auxiliar administrativo escolar', 'escuelas', 'Control escolar', 1,
   'Llevarás el control escolar: inscripciones, credenciales, boletas y atención a padres de familia en ventanilla.',
   10800, 12000, 'mixto', 'Lunes a viernes de 8:00 a 16:00', 'planta',
   '{de_ley,vales}', 'Coyoacán', null, false, 'preparatoria', 6,
   '{Excel,"Atención a padres de familia"}', false, null,
   'publicada', now() - interval '15 days');

-- Fin de semana es medio tiempo: no se compara con el salario mínimo mensual (RF-106).
update public.vacantes set jornada = 'medio_tiempo', horas_semana = 18
 where id = 'e2000000-0000-4000-8000-000000000007';

---------------------------------------------------------------------------------------------------
-- Para la lista de la cuenta de la demo (empresa@prueba.test): una pausada y un borrador
---------------------------------------------------------------------------------------------------
insert into public.vacantes (
  id, organizacion_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno, horario,
  contrato, prestaciones, municipio, escolaridad_min, experiencia_min_meses, estado, publicada_en
) values
  ('e2000000-0000-4000-8000-000000000011', 'e1000000-0000-4000-8000-000000000001',
   'Camillero o camillera', 'salud', 'Urgencias', 1,
   'Trasladarás pacientes entre áreas de la clínica con cuidado y a tiempo, y apoyarás en la limpieza de camillas.',
   10800, 11500, 'nocturno', 'Lunes a viernes de 22:00 a 6:00', 'planta',
   '{de_ley,uniforme}', 'Metepec', 'secundaria', 0, 'pausada', now() - interval '9 days');

insert into public.vacantes (id, organizacion_id, titulo, sector, area, municipio, turno) values
  ('e2000000-0000-4000-8000-000000000012', 'e1000000-0000-4000-8000-000000000001',
   'Médica o médico general', 'salud', 'Consulta externa', 'Metepec', 'matutino');
