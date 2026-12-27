-- Datos de prueba (D-135): lo propio de cada sector en vacantes que ya existen (20 y 40), para ver el
-- detalle completo. Mismas claves que `esquemaCamposSalud`, `…Restaurantes` y `…Escuelas`.
update public.vacantes v
   set campos_sector = c.campos
  from (values
    -- Salud
    ('e2000000-0000-4000-8000-000000000001'::uuid,
     '{"guardias":false,"esquemaGuardia":null,"horarioGuardia":null,"cedula":"requerida"}'::jsonb),
    ('e2000000-0000-4000-8000-000000000031',
     '{"guardias":true,"esquemaGuardia":"12x36","horarioGuardia":"de 7:00 a 19:00","cedula":"requerida"}'),
    -- Restaurantes
    ('e2000000-0000-4000-8000-000000000005',
     '{"propinas":false,"propinasAprox":null,"turnoPartido":true,"diaDescanso":"entre_semana","transporteCierre":false}'),
    ('e2000000-0000-4000-8000-000000000006',
     '{"propinas":true,"propinasAprox":3000,"turnoPartido":false,"diaDescanso":"entre_semana","transporteCierre":true}'),
    -- Escuelas
    ('e2000000-0000-4000-8000-000000000008',
     '{"nivel":"primaria","materia":null,"duracion":"ciclo_completo","inicio":"Ciclo escolar 2027-2028"}'),
    ('e2000000-0000-4000-8000-000000000009',
     '{"nivel":"secundaria","materia":"Inglés","duracion":"semestre","inicio":"Febrero de 2027"}')
  ) as c (id, campos)
 where v.id = c.id;

-- Una por honorarios, para ver su aviso: sin prestaciones y por horas.
update public.vacantes
   set contrato = 'honorarios', prestaciones = '{}', jornada = 'por_horas', horas_semana = 35
 where id = 'e2000000-0000-4000-8000-000000000009';
