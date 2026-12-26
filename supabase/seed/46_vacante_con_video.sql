-- Datos de prueba (D-140): una vacante de la Clínica Santa Lucía (la cuenta de la demo) que pide 3
-- respuestas y un video, donde nadie se ha postulado. Le queda bien a Ana.
insert into public.vacantes (
  id, organizacion_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno, horario,
  contrato, prestaciones, municipio, escolaridad_min, experiencia_min_meses, habilidades, pide_video,
  pregunta_video, estado, publicada_en
) values
  ('e2000000-0000-4000-8000-000000000024', 'e1000000-0000-4000-8000-000000000001',
   'Enfermera o enfermero de vacunación', 'salud', 'Consulta externa', 1,
   'Aplicarás vacunas a niñas, niños y personas adultas, cuidarás la red de frío y llevarás el registro de cada dosis.',
   14000, 16000, 'matutino', 'Lunes a viernes de 8:00 a 15:00', 'planta',
   '{de_ley,uniforme}', 'Metepec', 'licenciatura', 12,
   '{"Toma de signos vitales","Atención a pacientes pediátricos"}', true,
   '¿Cómo le explicas a una niña que le vas a poner una vacuna?',
   'publicada', now() - interval '1 day');

insert into public.preguntas_descarte (vacante_id, orden, texto, respuesta_esperada) values
  ('e2000000-0000-4000-8000-000000000024', 1, '¿Has aplicado vacunas a niñas y niños?', true),
  ('e2000000-0000-4000-8000-000000000024', 2, '¿Sabes manejar una red de frío?', true),
  ('e2000000-0000-4000-8000-000000000024', 3, '¿Puedes trabajar de lunes a viernes por la mañana?', true);
