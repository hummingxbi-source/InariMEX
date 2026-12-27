-- RN-17 (Luis, junta del 15 de diciembre): quien retira su postulación puede volver a postularse a la
-- misma vacante, pero hasta 2 días después. Ver D-130.
--
-- Volver crea una postulación nueva y la retirada se queda en el historial: la empresa no recupera el
-- CV, los mensajes ni las entrevistas de la anterior. Sigue habiendo una sola activa por vacante, y
-- quien fue descartado o contratado no puede volver.
-- `postulaciones` y `postularme` son de C: revisa Curiel.

alter table public.postulaciones drop constraint postulaciones_una_por_vacante;
create unique index postulaciones_una_activa_por_vacante
  on public.postulaciones (candidato_id, vacante_id) where estado <> 'retirada';

-- Igual que en 20261219150000, más la espera de 2 días.
create or replace function public.postularme(p_vacante_id uuid, p_respuestas jsonb default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  vacante public.vacantes%rowtype;
  nueva uuid;
  preguntas int;
  contestadas int;
  cumple boolean;
  retirada_en timestamptz;
begin
  if yo is null or privado.rol_actual() is distinct from 'candidato' then
    raise exception 'Solo un candidato puede postularse'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  if not exists (select 1 from public.candidatos where perfil_id = yo) then
    raise exception 'Completa tu CV antes de postularte'
      using errcode = 'check_violation', hint = 'cv_incompleto';
  end if;

  -- for share: que la vacante no se cierre ni se pause a la mitad de la postulación.
  select * into vacante
    from public.vacantes
   where id = p_vacante_id
     and estado = 'publicada'
     and estado_seguridad = 'normal'
     and vence_en > now()
     and sucursal_id not in (select privado.sucursales_ocultas())
     for share;
  if vacante.id is null then
    raise exception 'La vacante ya no recibe postulaciones'
      using errcode = 'check_violation', hint = 'vacante_no_disponible';
  end if;

  -- RN-15: con preguntas de descarte hay que contestarlas todas. No cumplir no impide postularse.
  select count(*) into preguntas from public.preguntas_descarte q where q.vacante_id = vacante.id;
  if preguntas = 0 then
    p_respuestas := null;
  else
    select count(distinct q.id), bool_and((r.value ->> 'respuesta')::boolean = q.respuesta_esperada)
      into contestadas, cumple
      from jsonb_array_elements(case when jsonb_typeof(p_respuestas) = 'array' then p_respuestas else '[]' end) r
      join public.preguntas_descarte q
        on q.vacante_id = vacante.id and q.id::text = r.value ->> 'pregunta_id'
     where jsonb_typeof(r.value -> 'respuesta') = 'boolean';
    if contestadas <> preguntas or jsonb_array_length(p_respuestas) <> preguntas then
      raise exception 'Contesta todas las preguntas de la empresa'
        using errcode = 'check_violation', hint = 'faltan_respuestas';
    end if;
  end if;

  -- RN-17: quien se retiró puede volver a los 2 días. El detalle lleva la fecha para la pantalla.
  select max(ev.creado_en) into retirada_en
    from public.postulaciones p
    join public.postulacion_eventos ev on ev.postulacion_id = p.id and ev.a_estado = 'retirada'
   where p.candidato_id = yo and p.vacante_id = vacante.id and p.estado = 'retirada';
  if retirada_en > now() - interval '2 days' then
    raise exception 'Podrás volver a postularte dos días después de haberte retirado'
      using errcode = 'check_violation', hint = 'espera_para_volver',
            detail = to_char((retirada_en + interval '2 days') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  end if;

  begin
    insert into public.postulaciones (
      candidato_id, vacante_id, organizacion_id, coincidencia, respuestas_descarte, cumple_descarte
    )
    values (
      yo, vacante.id, vacante.organizacion_id, privado.calcular_coincidencia(yo, vacante.id), p_respuestas, cumple
    )
    returning id into nueva;
  exception when unique_violation then
    raise exception 'Ya te postulaste a esta vacante'
      using errcode = 'unique_violation', hint = 'ya_postulado';
  end;

  insert into public.postulacion_eventos (postulacion_id, de_estado, a_estado, actor_id, actor_rol)
  values (nueva, null, 'enviada', yo, 'candidato');

  return nueva;
end;
$$;
comment on function public.postularme(uuid, jsonb) is
  'Parte C. Postula al candidato de la sesión. Errores con pista: sin_permiso, cv_incompleto, '
  'vacante_no_disponible, ya_postulado, faltan_respuestas, espera_para_volver (el detalle trae la fecha).';
