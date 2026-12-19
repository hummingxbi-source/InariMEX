-- Datos de prueba (D-033). Solo datos ficticios y solo para local.
-- 1. Logos generados con IA (supabase/seed/logos-empresas/<id>/logo.webp; LEEME-logos-organizaciones.md).
--    Restaurante Ejemplo Reforma se queda sin logo a propósito: así se ven sus iniciales.
update public.organizaciones
   set logo_path = id::text || '/logo.webp'
 where id in (
   'e1000000-0000-4000-8000-000000000001',
   'e1000000-0000-4000-8000-000000000002',
   'e1000000-0000-4000-8000-000000000003',
   'e1000000-0000-4000-8000-000000000005'
 );

-- 2. Más vacantes de salud que le quedan bien a Ana (Metepec, matutino o mixto, $14,000 a
--    $17,000), para que el inicio tenga varios carteles de "Te quedan muy bien".
insert into public.vacantes (
  id, organizacion_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, turno, horario,
  contrato, prestaciones, municipio, direccion, mostrar_direccion, escolaridad_min,
  experiencia_min_meses, habilidades, pide_video, pregunta_video, estado, publicada_en
) values
  ('e2000000-0000-4000-8000-000000000020', 'e1000000-0000-4000-8000-000000000001',
   'Enfermera de urgencias pediátricas', 'salud', 'Urgencias', 1,
   'Atenderás a niñas y niños en urgencias: valoración inicial, toma de signos vitales, curaciones y acompañamiento a las familias. Equipo de 6 personas por turno.',
   15000, 18000, 'matutino', 'Lunes a viernes de 7:00 a 15:00', 'planta',
   '{de_ley,uniforme,capacitacion}', 'Metepec', null, false, 'licenciatura', 24,
   '{"Atención a pacientes pediátricos","Toma de signos vitales",Curaciones}', false, null,
   'publicada', now() - interval '2 days'),

  ('e2000000-0000-4000-8000-000000000021', 'e1000000-0000-4000-8000-000000000002',
   'Enfermera o enfermero de hospitalización', 'salud', 'Hospitalización', 2,
   'Abrimos piso de hospitalización en Metepec. Administrarás medicamentos, harás curaciones y llevarás el expediente clínico de tus pacientes.',
   14500, 16500, 'matutino', 'Lunes a viernes de 7:00 a 14:00', 'planta',
   '{de_ley,vales,seguro_gastos_medicos}', 'Metepec', null, false, 'licenciatura', 12,
   '{"Administración de medicamentos",Curaciones,"Manejo de expediente clínico"}', false, null,
   'publicada', now() - interval '5 hours'),

  ('e2000000-0000-4000-8000-000000000022', 'e1000000-0000-4000-8000-000000000001',
   'Jefa o jefe de piso de enfermería', 'salud', 'Hospitalización', 1,
   'Coordinarás al equipo de enfermería del piso: roles de turno, entrega de guardia y calidad del expediente clínico.',
   17000, 20000, 'mixto', 'Rol de turnos de 8 horas', 'planta',
   '{de_ley,superiores,capacitacion}', 'Metepec', null, false, 'licenciatura', 60,
   '{"Manejo de expediente clínico","Trabajo en equipo","Administración de medicamentos"}', false,
   null, 'publicada', now() - interval '4 days'),

  ('e2000000-0000-4000-8000-000000000023', 'e1000000-0000-4000-8000-000000000002',
   'Enfermera de consulta externa', 'salud', 'Consulta externa', 1,
   'Apoyarás en consulta externa: somatometría, signos vitales y orientación a pacientes antes de pasar con el médico.',
   13000, 15000, 'matutino', 'Lunes a viernes de 8:00 a 15:00', 'planta',
   '{de_ley,vales}', 'Toluca', null, false, 'tecnico', 12,
   '{"Toma de signos vitales","Trabajo en equipo"}', false, null,
   'publicada', now() - interval '6 days');
