-- Datos semilla de las postulaciones (Parte C). Solo datos ficticios y solo para local
-- (`supabase db reset`). Las personas son las de la semilla de A y las vacantes las de B.
--
-- Cada persona se postula solo a vacantes de su sector. Las fechas son relativas a hoy:
--   Ana (salud)        Enfermera general (Clínica Santa Lucía, la cuenta de la demo) · entrevista
--                      Auxiliar de enfermería (Clínica Santa Lucía) · en revisión
--                      Recepcionista (Hospital Ejemplo del Sur) · descartada
--   Carlos (cocina)    Cocinero de línea (Fonda) · vista
--                      Ayudante de cocina (Fonda) · la retiró él
--   Lucía (escuelas)   Maestra de primaria (Colegio) · enviada
--                      Maestra de inglés (Colegio) · contratada
--                      Auxiliar administrativo (Colegio) · descartada
--   Diego (meseros)    Mesero (Restaurante Ejemplo Reforma) · enviada
--                      Ayudante de cocina (Fonda) · en revisión
--
-- La semilla escribe directo como postgres (no hay sesión). La app siempre pasa por
-- public.postularme y public.cambiar_estado_postulacion. Sin video ni respuestas de descarte
-- todavía (RN-15 y RN-16 llegan después).
do $$
declare
  p record;
  nueva uuid;
  empresa uuid;
  dueno uuid;
  i int;
  cuando timestamptz;
begin
  for p in
    select * from (values
      -- candidato, vacante, estados por los que pasó, hace cuánto se postuló, tiempo entre pasos, nota del último paso
      ('11111111-1111-4111-8111-111111111111'::uuid, 'e2000000-0000-4000-8000-000000000001'::uuid,
       array['enviada', 'vista', 'en_revision', 'entrevista'], interval '20 hours', interval '4 hours',
       'Te esperamos el jueves a las 10:00 en la recepción de la clínica.'),
      ('11111111-1111-4111-8111-111111111111', 'e2000000-0000-4000-8000-000000000002',
       array['enviada', 'vista', 'en_revision'], interval '20 days', interval '2 days', null),
      ('11111111-1111-4111-8111-111111111111', 'e2000000-0000-4000-8000-000000000003',
       array['enviada', 'vista', 'descartado'], interval '2 days', interval '12 hours', null),
      ('44444444-4444-4444-8444-444444444444', 'e2000000-0000-4000-8000-000000000005',
       array['enviada', 'vista'], interval '1 day', interval '6 hours', null),
      ('44444444-4444-4444-8444-444444444444', 'e2000000-0000-4000-8000-000000000007',
       array['enviada', 'retirada'], interval '5 days', interval '1 day', null),
      ('55555555-5555-4555-8555-555555555555', 'e2000000-0000-4000-8000-000000000008',
       array['enviada'], interval '10 hours', interval '0', null),
      ('55555555-5555-4555-8555-555555555555', 'e2000000-0000-4000-8000-000000000009',
       array['enviada', 'vista', 'en_revision', 'entrevista', 'contratado'], interval '9 days',
       interval '2 days', '¡Bienvenida al equipo! Te esperamos el lunes a las 7:00.'),
      ('55555555-5555-4555-8555-555555555555', 'e2000000-0000-4000-8000-000000000010',
       array['enviada', 'vista', 'descartado'], interval '14 days', interval '3 days', null),
      ('66666666-6666-4666-8666-666666666666', 'e2000000-0000-4000-8000-000000000006',
       array['enviada'], interval '3 hours', interval '0', null),
      ('66666666-6666-4666-8666-666666666666', 'e2000000-0000-4000-8000-000000000007',
       array['enviada', 'vista', 'en_revision'], interval '4 days', interval '1 day', null)
    ) as t (candidato, vacante, estados, hace, paso, nota)
  loop
    select v.organizacion_id into empresa from public.vacantes v where v.id = p.vacante;
    select m.perfil_id into dueno
      from public.miembros m
     where m.organizacion_id = empresa and m.rol = 'dueno';

    insert into public.postulaciones (
      candidato_id, vacante_id, organizacion_id, estado, coincidencia, creado_en, actualizado_en
    ) values (
      p.candidato, p.vacante, empresa, p.estados[cardinality(p.estados)],
      privado.calcular_coincidencia(p.candidato, p.vacante),
      now() - p.hace, now() - p.hace + p.paso * (cardinality(p.estados) - 1)
    )
    returning id into nueva;

    for i in 1 .. cardinality(p.estados) loop
      cuando := now() - p.hace + p.paso * (i - 1);
      insert into public.postulacion_eventos (
        postulacion_id, de_estado, a_estado, nota, actor_id, actor_rol, creado_en
      ) values (
        nueva,
        case when i = 1 then null else p.estados[i - 1] end,
        p.estados[i],
        case when i = cardinality(p.estados) and i > 1 then p.nota end,
        case when i = 1 or p.estados[i] = 'retirada' then p.candidato else dueno end,
        case when i = 1 or p.estados[i] = 'retirada' then 'candidato' else 'empresa' end::public.rol_usuario,
        cuando
      );
    end loop;
  end loop;
end;
$$;
