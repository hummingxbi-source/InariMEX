-- Datos semilla de la Parte A. Solo datos ficticios y solo para local (`supabase db reset`).
-- La candidata de prueba (candidata@prueba.test) trae su CV a medias: pasos 1 y 2 completos,
-- para poder probar el asistente desde el paso 3 y ver el avance en el inicio.

update public.perfiles
   set nombre = 'Ana Prueba López'
 where id = '11111111-1111-4111-8111-111111111111';

insert into public.candidatos (
  perfil_id, celular, municipio, sector, puesto_deseado, sin_experiencia
) values (
  '11111111-1111-4111-8111-111111111111', '5500000001', 'Metepec', 'salud',
  'Enfermera general', false
);

insert into public.experiencias (candidato_id, puesto, empresa, inicio, fin, actividades)
values
  ('11111111-1111-4111-8111-111111111111', 'Auxiliar de enfermería', 'Clínica Ficticia del Valle',
   date '2022-03-01', null, 'Toma de signos vitales, apoyo en curaciones y registro de pacientes.'),
  ('11111111-1111-4111-8111-111111111111', 'Recepcionista', 'Consultorio Ejemplo',
   date '2020-01-15', date '2022-02-28', 'Agenda de citas y atención a pacientes.');
