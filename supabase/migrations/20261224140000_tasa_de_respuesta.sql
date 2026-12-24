-- Parte B · Fase 4: tasa de respuesta (EMPRESA-CIERRE 4.5). La encuesta después de la entrevista la
-- llena el candidato y es de A (desde febrero). Lo que sí mide la app hoy, con los cambios de estado
-- de los últimos 30 días, es qué tan seguido responde la empresa a quienes se postulan: es la base
-- de la insignia "empresa que responde" (Indeed la da con más del 51% atendidas en 30 días). Se
-- muestra como frase, igual que la encuesta.
--
-- "Responder" = la empresa movió la postulación fuera de "enviada" (la vio, la pasó a revisión, a
-- entrevista o la descartó). Es a nivel de organización, como la insignia que ve el candidato. Lo
-- ve cualquier miembro de la empresa (no trae datos de ninguna persona). Función de solo lectura.

create function public.tasa_de_respuesta()
returns table (total integer, respondidas integer, porcentaje integer)
language sql
stable
security definer
set search_path = ''
as $$
  with mias as (
    select p.id
      from public.postulaciones p
      join public.vacantes v on v.id = p.vacante_id
     where v.organizacion_id = (select privado.mi_organizacion())
       and p.creado_en > now() - interval '30 days'
       and p.estado <> 'retirada'
  ),
  respondidas as (
    select m.id from mias m
     where exists (
       select 1 from public.postulacion_eventos pe
        where pe.postulacion_id = m.id
          and pe.actor_rol = 'empresa'
          and pe.a_estado <> 'enviada'
     )
  )
  select
    (select count(*)::int from mias),
    (select count(*)::int from respondidas),
    case
      when (select count(*) from mias) = 0 then 0
      else round((select count(*) from respondidas)::numeric / (select count(*) from mias) * 100)::int
    end
  -- Solo un miembro de una empresa tiene organización; a un candidato le sale vacío.
  where (select privado.mi_rol_en_organizacion()) is not null
$$;

comment on function public.tasa_de_respuesta() is
  'Parte B. Qué tan seguido responde la empresa en 30 días (EMPRESA-CIERRE 4.5). Solo conteos.';

revoke all on function public.tasa_de_respuesta() from public, anon, authenticated, service_role;
grant execute on function public.tasa_de_respuesta() to authenticated;
