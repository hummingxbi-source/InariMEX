-- Datos de prueba (D-139): dos invitaciones para Ana (RF-116), a vacantes donde no se ha postulado. Una
-- acaba de llegar y a la otra, de la Clínica Santa Lucía, le quedan 4 días.
insert into public.invitaciones (vacante_id, organizacion_id, candidato_id, creado_en, vence_en)
select v.id, v.organizacion_id, '11111111-1111-4111-8111-111111111111',
       now() - i.hace, now() - i.hace + interval '14 days'
  from (values
    ('e2000000-0000-4000-8000-000000000021'::uuid, interval '5 hours'),
    ('e2000000-0000-4000-8000-000000000022', interval '10 days')
  ) as i (vacante, hace)
  join public.vacantes v on v.id = i.vacante;
