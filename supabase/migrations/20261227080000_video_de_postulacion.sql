-- Parte C · video de la postulación (RN-16, RF-35, D-129). El archivo vive en Cloudflare Stream; aquí,
-- de quién es y para qué vacante. Una postulación solo puede llevar un video de esta tabla.

create table public.videos (
  uid text primary key check (uid ~ '^[a-f0-9]{32}$'),
  -- Si se borra la cuenta o la vacante, el renglón se queda: es la llave para borrarlo en Stream.
  candidato_id uuid references public.candidatos (perfil_id) on delete set null,
  vacante_id uuid references public.vacantes (id) on delete set null,
  -- Cuándo confirmó Stream que lo recibió. Null: solo se pidió dónde subirlo.
  subido_en timestamptz,
  creado_en timestamptz not null default now()
);
comment on table public.videos is
  'Parte C. Videos de postulación en Cloudflare Stream. Nadie la lee directo: todo pasa por funciones.';
create index videos_candidato on public.videos (candidato_id, creado_en desc);
create index videos_vacante on public.videos (vacante_id);
alter table public.videos enable row level security;
revoke all on public.videos from public, anon, authenticated, service_role;

create unique index postulaciones_video on public.postulaciones (video_uid) where video_uid is not null;

-- Quitar el video vencido no es un avance de la postulación: no debe subirla en "Mis postulaciones".
drop trigger postulaciones_actualizado_en on public.postulaciones;
create trigger postulaciones_actualizado_en before update on public.postulaciones
  for each row when (new.video_uid is not distinct from old.video_uid)
  execute function privado.tocar_actualizado_en();

-- Antes de pedirle a Stream dónde subirlo. 'si', o por qué no.
create function public.puedo_grabar_video(p_vacante_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  pide boolean;
begin
  if yo is null or privado.rol_actual() is distinct from 'candidato'
     or not exists (select 1 from public.candidatos c where c.perfil_id = yo) then
    return 'sin_permiso';
  end if;
  select v.pide_video into pide
    from public.vacantes v
   where v.id = p_vacante_id and v.estado = 'publicada' and v.estado_seguridad = 'normal'
     and v.vence_en > now() and v.sucursal_id not in (select privado.sucursales_ocultas());
  if pide is null then return 'no_disponible'; end if;
  if not pide then return 'no_pide_video'; end if;
  if exists (select 1 from public.postulaciones p
              where p.candidato_id = yo and p.vacante_id = p_vacante_id and p.estado <> 'retirada') then
    return 'ya_postulado';
  end if;
  -- Puede repetirlo, pero cada intento aparta espacio que se paga.
  if (select count(*) from public.videos v
       where v.candidato_id = yo and v.creado_en > now() - interval '1 day') >= 20 then
    return 'demasiados';
  end if;
  return 'si';
end;
$$;

-- Solo el servidor: si el candidato pudiera anotar un uid, podría poner el de alguien más.
create function public.anotar_video(p_uid text, p_candidato_id uuid, p_vacante_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.videos (uid, candidato_id, vacante_id) values (p_uid, p_candidato_id, p_vacante_id)
$$;

-- Falso si ese video no es de esa persona.
create function public.confirmar_video(p_uid text, p_candidato_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with listo as (
    update public.videos set subido_en = coalesce(subido_en, now())
     where uid = p_uid and candidato_id = p_candidato_id
    returning 1
  )
  select exists (select 1 from listo)
$$;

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
  video text;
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

  -- RN-16: el último que grabó para esta vacante. Si ya se postuló, el error es ese y no el video.
  if vacante.pide_video then
    select v.uid into video
      from public.videos v
     where v.candidato_id = yo and v.vacante_id = vacante.id and v.subido_en is not null
       and v.creado_en > now() - interval '1 day'
       and not exists (select 1 from public.postulaciones p where p.video_uid = v.uid)
     order by v.creado_en desc limit 1;
    if video is null and not exists (
      select 1 from public.postulaciones p
       where p.candidato_id = yo and p.vacante_id = vacante.id and p.estado <> 'retirada'
    ) then
      raise exception 'Graba el video que pide la empresa'
        using errcode = 'check_violation', hint = 'falta_video';
    end if;
  end if;

  begin
    insert into public.postulaciones (
      candidato_id, vacante_id, organizacion_id, coincidencia, respuestas_descarte, cumple_descarte, video_uid
    )
    values (
      yo, vacante.id, vacante.organizacion_id, privado.calcular_coincidencia(yo, vacante.id), p_respuestas, cumple, video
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
  'vacante_no_disponible, ya_postulado, faltan_respuestas, falta_video, espera_para_volver (el detalle trae la fecha).';

-- Videos que ya no se deben guardar. limpieza.dias_video en `config` (90, RN-16); 0 apaga ese plazo.
create function public.videos_por_borrar(p_limite integer default 100)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select x.uid
    from public.videos x
    left join public.vacantes v on v.id = x.vacante_id
    left join public.organizaciones o on o.id = v.organizacion_id
    cross join (select privado.ajuste_numero('limpieza.dias_video', 90) as video,
                       privado.ajuste_numero('limpieza.dias_empresa_cerrada', 90) as empresa) dias
   where x.candidato_id is null or x.vacante_id is null
      -- El que nunca mandó. Para postularse sirve un día; el segundo es margen para no quitárselo a medias.
      or (x.creado_en < now() - interval '2 days'
          and not exists (select 1 from public.postulaciones p where p.video_uid = x.uid))
      or ((
            (dias.video > 0 and case when v.estado = 'cerrada' then v.cerrada_en else v.vence_en end
                                < now() - dias.video * interval '1 day')
            or (dias.empresa > 0 and o.estado_seguridad = 'cierre_solicitado'
                and o.cierre_solicitado_en < now() - dias.empresa * interval '1 day')
          )
          -- Con un reporte abierto puede hacer falta para resolverlo.
          and not exists (select 1 from public.reportes r where r.estado = 'abierto'
                           and (r.vacante_id = x.vacante_id or r.candidato_id = x.candidato_id)))
   order by x.creado_en
   limit least(greatest(p_limite, 1), 1000)
$$;

-- Después de borrarlos en Stream.
create function public.videos_borrados(p_uids text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  cuantos integer;
begin
  update public.postulaciones set video_uid = null where video_uid = any (p_uids);
  delete from public.videos where uid = any (p_uids);
  get diagnostics cuantos = row_count;
  if cuantos > 0 then
    perform privado.registrar_auditoria('limpieza.videos', null, null, jsonb_build_object('borrados', cuantos));
  end if;
  return cuantos;
end;
$$;

revoke all on function public.puedo_grabar_video(uuid), public.anotar_video(text, uuid, uuid),
  public.confirmar_video(text, uuid), public.videos_por_borrar(integer), public.videos_borrados(text[])
  from public, anon, authenticated, service_role;
grant execute on function public.puedo_grabar_video(uuid) to authenticated;
grant execute on function public.anotar_video(text, uuid, uuid), public.confirmar_video(text, uuid),
  public.videos_por_borrar(integer), public.videos_borrados(text[]) to service_role;
