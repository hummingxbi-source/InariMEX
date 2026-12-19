-- Datos semilla de la Parte B (Fase 0). Solo datos ficticios y solo para local.
-- Para ver la app con cada tipo de cuenta. Contraseña de todas: prueba-inarimex-local
--   duena@prueba.test        Elena, dueña de la cuenta de Hospital Ficticio Jardín: ve Neza y Metepec
--   encargada@prueba.test    Nora, encargada de Neza: solo ve Neza
--   reclutador@prueba.test   Raúl, reclutador de Metepec: solo ve Metepec y no publica
--   en-revision@prueba.test  Óscar, Escuela Ejemplo Horizonte: espera a que la verifiquen
-- El local único es Fonda Ficticia La Esquina (fonda@prueba.test).

do $$
declare
  cuenta record;
begin
  for cuenta in
    select * from (values
      ('e0000000-0000-4000-8000-000000000011'::uuid, 'duena@prueba.test', 'Elena Prueba Ríos'),
      ('e0000000-0000-4000-8000-000000000012'::uuid, 'encargada@prueba.test', 'Nora Prueba León'),
      ('e0000000-0000-4000-8000-000000000013'::uuid, 'reclutador@prueba.test', 'Raúl Prueba Mora'),
      ('e0000000-0000-4000-8000-000000000014'::uuid, 'en-revision@prueba.test', 'Óscar Prueba Luna')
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
  end loop;
end;
$$;

insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, descripcion, estado_verificacion) values
  ('e1000000-0000-4000-8000-000000000011', 'Hospital Ficticio Jardín', 'clinica_hospital', 'salud',
   'Nezahualcóyotl', 'Grupo de hospitales de prueba con dos sedes en el Estado de México.', 'verificada'),
  ('e1000000-0000-4000-8000-000000000012', 'Escuela Ejemplo Horizonte', 'escuela', 'escuelas',
   'Toluca', 'Primaria de prueba que espera su verificación.', 'en_revision');

-- Los RFC son inventados: ninguno es de una empresa real.
insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal, constancia_path, estado, verificado_en) values
  ('e3000000-0000-4000-8000-000000000011', 'e1000000-0000-4000-8000-000000000011', 'HFJ010101AA1',
   'Hospital Ficticio Jardín de Prueba SA de CV', '57000',
   'e1000000-0000-4000-8000-000000000011/constancia.pdf', 'verificado', now() - interval '20 days'),
  ('e3000000-0000-4000-8000-000000000012', 'e1000000-0000-4000-8000-000000000012', 'EEH020202BB2',
   'Escuela Ejemplo Horizonte de Prueba SC', '50000',
   'e1000000-0000-4000-8000-000000000012/constancia.pdf', 'pendiente', null);
insert into public.verificaciones (organizacion_id, tipo, resultado, creado_en) values
  ('e1000000-0000-4000-8000-000000000012', 'resolucion', 'enviada', now() - interval '3 hours');

-- La primera sucursal ya la creó la base; aquí se le ponen nombre y domicilio, y se agrega la segunda.
update public.sucursales
   set id = 'e4000000-0000-4000-8000-000000000011', nombre_corto = 'Neza',
       domicilio = 'Avenida Ficticia 11, Benito Juárez', cp = '57000',
       rfc_id = 'e3000000-0000-4000-8000-000000000011'
 where organizacion_id = 'e1000000-0000-4000-8000-000000000011';
insert into public.sucursales (id, organizacion_id, nombre_corto, domicilio, municipio, cp, rfc_id, estado_verificacion) values
  ('e4000000-0000-4000-8000-000000000012', 'e1000000-0000-4000-8000-000000000011', 'Metepec',
   'Calle Ficticia 22, Centro', 'Metepec', '52140', 'e3000000-0000-4000-8000-000000000011', 'verificada');
update public.sucursales set domicilio = 'Calle Ejemplo 33, Centro', cp = '50000'
 where organizacion_id = 'e1000000-0000-4000-8000-000000000012';

insert into public.miembros (organizacion_id, perfil_id, rol, puesto, celular) values
  ('e1000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000011', 'dueno',
   'Directora de recursos humanos', '5500000111'),
  ('e1000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000012', 'encargado',
   'Jefa de enfermería', '5500000112'),
  ('e1000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000013', 'reclutador',
   'Auxiliar de recursos humanos', '5500000113'),
  ('e1000000-0000-4000-8000-000000000012', 'e0000000-0000-4000-8000-000000000014', 'dueno',
   'Director', '5500000114');
insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id) values
  ('e1000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000012', 'e4000000-0000-4000-8000-000000000011'),
  ('e1000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000013', 'e4000000-0000-4000-8000-000000000012');

update public.organizacion_plan set estado = 'prueba', vence_en = now() + interval '30 days'
 where organizacion_id = 'e1000000-0000-4000-8000-000000000011';

insert into public.vacantes (
  id, organizacion_id, sucursal_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno,
  horario, contrato, prestaciones, municipio, escolaridad_min, experiencia_min_meses, habilidades, estado,
  publicada_en
) values
  ('e2000000-0000-4000-8000-000000000031', 'e1000000-0000-4000-8000-000000000011',
   'e4000000-0000-4000-8000-000000000011', 'Enfermera o enfermero de quirófano', 'salud', 'Quirófano', 2,
   'Apoyarás en cirugías programadas: preparación de la sala, conteo de material y cuidado del paciente.',
   15500, 18500, 'matutino', 'Lunes a viernes de 7:00 a 15:00', 'planta', '{de_ley,uniforme}',
   'Nezahualcóyotl', 'licenciatura', 12, '{"Toma de signos vitales"}', 'publicada', now() - interval '2 days'),
  ('e2000000-0000-4000-8000-000000000032', 'e1000000-0000-4000-8000-000000000011',
   'e4000000-0000-4000-8000-000000000012', 'Enfermera o enfermero de piso', 'salud', 'Hospitalización', 1,
   'Cuidarás a pacientes hospitalizados: medicamentos, signos vitales y registro en el expediente clínico.',
   14500, 17000, 'matutino', 'Lunes a viernes de 7:00 a 15:00', 'planta', '{de_ley,vales}',
   'Metepec', 'licenciatura', 12, '{"Toma de signos vitales","Curaciones"}', 'publicada', now() - interval '1 day');

-- Ana se postuló a las dos: cada sede lleva su proceso y no sabe de la otra.
insert into public.postulaciones (id, candidato_id, vacante_id, organizacion_id, estado, coincidencia, creado_en, actualizado_en)
select p.id, '11111111-1111-4111-8111-111111111111', p.vacante, 'e1000000-0000-4000-8000-000000000011', p.estado,
       privado.calcular_coincidencia('11111111-1111-4111-8111-111111111111', p.vacante), now() - p.hace, now() - p.hace
  from (values
    ('e5000000-0000-4000-8000-000000000031'::uuid, 'e2000000-0000-4000-8000-000000000031'::uuid, 'enviada', interval '1 day'),
    ('e5000000-0000-4000-8000-000000000032', 'e2000000-0000-4000-8000-000000000032', 'enviada', interval '6 hours')
  ) as p (id, vacante, estado, hace);
insert into public.postulacion_eventos (postulacion_id, a_estado, actor_id, actor_rol, creado_en)
select id, 'enviada', candidato_id, 'candidato', creado_en from public.postulaciones
 where id in ('e5000000-0000-4000-8000-000000000031', 'e5000000-0000-4000-8000-000000000032');

-- La entrevista que Ana ya tiene con la Clínica Santa Lucía (30_postulaciones.sql), sin confirmar.
insert into public.entrevistas (postulacion_id, organizacion_id, sucursal_id, numero, modalidad, inicia_en, quien_recibe, indicaciones)
select p.id, p.organizacion_id, v.sucursal_id, 1, 'presencial',
       date_trunc('day', now() at time zone 'America/Mexico_City' + interval '3 days') at time zone 'America/Mexico_City' + interval '10 hours',
       'Laura Prueba Gómez', 'Pregunta por recursos humanos en la recepción.'
  from public.postulaciones p join public.vacantes v on v.id = p.vacante_id
 where p.candidato_id = '11111111-1111-4111-8111-111111111111'
   and p.vacante_id = 'e2000000-0000-4000-8000-000000000001';
