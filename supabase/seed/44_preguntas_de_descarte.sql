-- Datos de prueba (D-138): 3 preguntas de Sí o No en "Enfermera de urgencias pediátricas" de la Clínica
-- Santa Lucía (la cuenta de la demo). Nadie de la semilla se ha postulado ahí, así que Ana puede
-- contestarlas y Laura verlas.
insert into public.preguntas_descarte (vacante_id, orden, texto, respuesta_esperada) values
  ('e2000000-0000-4000-8000-000000000020', 1, '¿Tienes cédula profesional de enfermería?', true),
  ('e2000000-0000-4000-8000-000000000020', 2, '¿Has atendido a niñas y niños en urgencias?', true),
  ('e2000000-0000-4000-8000-000000000020', 3, '¿Puedes empezar en las próximas dos semanas?', true);
