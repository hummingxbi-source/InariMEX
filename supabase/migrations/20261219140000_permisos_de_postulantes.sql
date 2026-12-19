-- Partes B y C · Fase 0: qué ve cada quien de un postulante. Curiel revisa: toca `postulaciones`,
-- `puede_ver_perfil` y dos funciones suyas (D-026, D-028). Acordado el 17 de diciembre (D-060).
-- Ver docs/PEDIDOS-DE-B-PARA-A-Y-C.md (2.2), docs/EMPRESA-CIERRE.md (4.1, 4.3, 4.4) y D-062.
--
-- Cambios contra lo que había:
--   * Un postulante lo ven el dueño y el equipo de ESA sucursal; con la sucursal o la organización en
--     pausa, nadie.
--   * La empresa pide el CV con abrir_cv, que anota quién lo abrió (el dueño lo ve), y el contacto con
--     contacto_de_postulante, que exige una entrevista confirmada. No lee `candidatos` directo: así
--     nadie abre un CV sin que quede registro.
--   * El video se entrega desde "En revisión", con video_de_postulacion.
--   * `respuestas_descarte` y `cumple_descarte` salen solo por resumen_postulantes: al candidato no se
--     le dice que no cumplió (D-041).
--   * Cada CV abierto queda anotado en `vistas_perfil` (quién, cuándo y desde qué sucursal).

---------------------------------------------------------------------------------------------------
-- Apoyo
---------------------------------------------------------------------------------------------------
create function privado.atiendo_vacante(p_vacante_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.vacantes v
     where v.id = p_vacante_id and v.sucursal_id in (select privado.mis_sucursales_activas())
  )
$$;

-- Con el plan vencido puede contestar y mover 30 días más; en disputa, desde el primer día solo ve.
create function privado.solo_lectura(p_organizacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.estado = 'en_disputa'
        or (p.estado = 'vencido'
            and p.desde < now() - privado.ajuste_numero('plan.dias_para_contestar', 30) * interval '1 day')
      from privado.plan_de(p_organizacion_id) p
  ), false)
$$;

-- La empresa de la sesión ve a este candidato: se postuló, sin retirarse, a una vacante de una de sus
-- sucursales activas. La usan las políticas de experiencias, formaciones, certificaciones, perfiles y
-- la foto, que no cambian.
create or replace function privado.veo_al_candidato(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.rol_actual() = 'empresa'
     and privado.puede_ver_perfil(privado.mi_organizacion(), p_candidato_id)
     and exists (
       select 1
         from public.postulaciones p
         join public.vacantes v on v.id = p.vacante_id
        where p.candidato_id = p_candidato_id
          and p.estado <> 'retirada'
          and v.sucursal_id in (select privado.mis_sucursales_activas())
     )
$$;

---------------------------------------------------------------------------------------------------
-- postulaciones: por sucursal, y sin video ni descarte a la vista.
---------------------------------------------------------------------------------------------------
drop policy "postulaciones: la empresa lee las de sus vacantes" on public.postulaciones;
create policy "postulaciones: el equipo lee las de sus sucursales"
on public.postulaciones for select to authenticated
using (
  organizacion_id = (select privado.mi_organizacion())
  and vacante_id in (
    select v.id from public.vacantes v
     where v.sucursal_id in (select privado.mis_sucursales_activas())
  )
);

revoke select on public.postulaciones from authenticated;
grant select (
  id, candidato_id, vacante_id, organizacion_id, estado, coincidencia, creado_en, actualizado_en
) on public.postulaciones to authenticated;

-- El CV se pide con abrir_cv.
drop policy "candidatos: la empresa lee a quien se postuló" on public.candidatos;

---------------------------------------------------------------------------------------------------
-- vistas_perfil: quién abrió qué CV (decisión 11). El dueño lo ve; es la base de los topes diarios.
---------------------------------------------------------------------------------------------------
create table public.vistas_perfil (
  id bigint generated always as identity primary key,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid references public.sucursales (id) on delete set null,
  usuario_id uuid references public.perfiles (id) on delete set null,
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  -- postulacion: no gasta del plan. base: se abrió desde la base de talentos.
  origen text not null check (origen in ('postulacion', 'base')),
  postulacion_id uuid references public.postulaciones (id) on delete set null,
  creado_en timestamptz not null default now()
);

comment on table public.vistas_perfil is
  'Parte B. Registro de CV abiertos. Lo escriben abrir_cv y abrir_cv_de_la_base.';
create index vistas_perfil_empresa on public.vistas_perfil (organizacion_id, creado_en desc);
create index vistas_perfil_usuario on public.vistas_perfil (usuario_id, creado_en desc);
create index vistas_perfil_candidato on public.vistas_perfil (candidato_id, creado_en desc);

---------------------------------------------------------------------------------------------------
-- entrevistas: varias por postulación.
---------------------------------------------------------------------------------------------------
create table public.entrevistas (
  id uuid primary key default gen_random_uuid(),
  postulacion_id uuid not null references public.postulaciones (id) on delete cascade,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  -- Dónde es (presencial): siempre un domicilio verificado de la empresa (RN-28).
  sucursal_id uuid references public.sucursales (id),
  numero smallint not null check (numero between 1 and 10),
  modalidad text not null check (modalidad in ('presencial', 'llamada', 'videollamada')),
  inicia_en timestamptz not null,
  duracion_min smallint not null default 30 check (duracion_min between 10 and 240),
  enlace text check (char_length(enlace) <= 500),
  quien_recibe text check (char_length(btrim(quien_recibe)) between 2 and 120),
  indicaciones text check (char_length(indicaciones) <= 500),
  estado text not null default 'propuesta' check (estado in (
    'propuesta', 'confirmada', 'cambio_pedido', 'cancelada', 'realizada', 'no_se_presento'
  )),
  -- Lo que escribió el candidato al pedir otro horario.
  respuesta text check (char_length(respuesta) <= 300),
  cambios_horario smallint not null default 0,
  -- Primera vez que el candidato tocó "Confirmo": desde ahí la empresa ve su contacto (RN-29).
  confirmada_en timestamptz,
  creada_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (postulacion_id, numero),
  constraint entrevistas_lugar check (
    (modalidad = 'presencial' and sucursal_id is not null and enlace is null)
    or (modalidad = 'videollamada' and enlace is not null)
    or (modalidad = 'llamada' and enlace is null)
  )
);

comment on table public.entrevistas is
  'Parte B. Entrevistas (RF-43). Se escriben solo con agendar_, reprogramar_, responder_ y '
  'terminar_entrevista.';
create index entrevistas_empresa on public.entrevistas (organizacion_id, inicia_en);

create trigger entrevistas_actualizado_en
before update on public.entrevistas
for each row execute function privado.tocar_actualizado_en();

-- Solo Google Meet, Zoom y Microsoft Teams, por https. La lista se cambia en config.
create function privado.enlace_de_video_valido(p_enlace text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with d as (
    select lower(substring(p_enlace from '^https://([A-Za-z0-9.-]+)(?:[/?#]|$)')) as dominio
  ), permitidos as (
    select jsonb_array_elements_text(coalesce(
      (select c.valor from public.config c
        where c.clave = 'entrevistas.dominios_video' and jsonb_typeof(c.valor) = 'array'),
      '["meet.google.com", "zoom.us", "teams.microsoft.com", "teams.live.com"]'::jsonb
    )) as p
  )
  select exists (
    select 1 from d, permitidos
     where d.dominio = permitidos.p or right(d.dominio, char_length(permitidos.p) + 1) = '.' || permitidos.p
  )
$$;

-- Revisa horario, lugar y enlace: lo mismo al agendar que al reprogramar.
create function privado.revisar_entrevista(
  p_organizacion_id uuid, p_modalidad text, p_inicia_en timestamptz, p_sucursal_id uuid, p_enlace text
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_inicia_en is null or p_inicia_en <= now() or p_inicia_en > now() + interval '90 days' then
    raise exception 'Elige una fecha de los próximos 90 días'
      using errcode = 'check_violation', hint = 'fecha_no_valida';
  end if;
  if p_modalidad = 'presencial' and not exists (
    select 1 from public.sucursales s
     where s.id = p_sucursal_id and s.organizacion_id = p_organizacion_id
       and s.estado = 'activa' and s.estado_verificacion = 'verificada' and s.estado_seguridad = 'normal'
  ) then
    raise exception 'La entrevista solo puede ser en un domicilio verificado de la empresa'
      using errcode = 'check_violation', hint = 'domicilio_no_verificado';
  end if;
  if p_modalidad = 'videollamada' and not coalesce(privado.enlace_de_video_valido(p_enlace), false) then
    raise exception 'Usa un enlace de Google Meet, Zoom o Teams'
      using errcode = 'check_violation', hint = 'enlace_no_valido';
  end if;
end;
$$;

---------------------------------------------------------------------------------------------------
-- agendar_entrevista: pasa la postulación a "entrevista" si estaba en revisión.
---------------------------------------------------------------------------------------------------
create function public.agendar_entrevista(
  p_postulacion_id uuid,
  p_modalidad text,
  p_inicia_en timestamptz,
  p_sucursal_id uuid default null,
  p_enlace text default null,
  p_quien_recibe text default null,
  p_indicaciones text default null,
  p_duracion_min integer default 30
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.postulaciones%rowtype;
  lugar uuid;
  nueva uuid;
begin
  select * into p from public.postulaciones where id = p_postulacion_id for update;
  if p.id is null or not privado.atiendo_vacante(p.vacante_id) then
    raise exception 'No encontramos esa postulación'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if privado.solo_lectura(p.organizacion_id) then
    raise exception 'Tu plan terminó: ya no puedes agendar' using errcode = 'check_violation', hint = 'solo_lectura';
  end if;
  if p.estado not in ('en_revision', 'entrevista') then
    raise exception 'Pasa a la persona a revisión antes de agendar'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  if p_modalidad = 'presencial' then
    select coalesce(p_sucursal_id, v.sucursal_id) into lugar from public.vacantes v where v.id = p.vacante_id;
  end if;
  perform privado.revisar_entrevista(p.organizacion_id, p_modalidad, p_inicia_en, lugar, p_enlace);

  if p.estado = 'en_revision' then
    perform public.cambiar_estado_postulacion(p.id, 'entrevista');
  end if;
  insert into public.entrevistas (
    postulacion_id, organizacion_id, sucursal_id, numero, modalidad, inicia_en, duracion_min, enlace,
    quien_recibe, indicaciones, creada_por
  )
  select p.id, p.organizacion_id, lugar, coalesce(max(e.numero), 0) + 1, p_modalidad, p_inicia_en, p_duracion_min,
         case when p_modalidad = 'videollamada' then btrim(p_enlace) end,
         nullif(btrim(p_quien_recibe), ''), nullif(btrim(p_indicaciones), ''), auth.uid()
    from public.entrevistas e where e.postulacion_id = p.id
  returning id into nueva;
  return nueva;
end;
$$;

-- Cambiar día u hora. Tras 2 cambios solo queda confirmar o cancelar.
create function public.reprogramar_entrevista(p_id uuid, p_inicia_en timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.entrevistas%rowtype;
begin
  select x.* into e from public.entrevistas x join public.postulaciones p on p.id = x.postulacion_id
   where x.id = p_id and privado.atiendo_vacante(p.vacante_id) for update of x;
  if e.id is null then
    raise exception 'No encontramos esa entrevista' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if e.estado not in ('propuesta', 'confirmada', 'cambio_pedido') or privado.solo_lectura(e.organizacion_id) then
    raise exception 'Esa entrevista ya no se puede cambiar'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  if e.cambios_horario >= privado.ajuste_numero('entrevistas.max_cambios', 2) then
    raise exception 'Ya cambió dos veces: confirma o cancela'
      using errcode = 'check_violation', hint = 'maximo_de_cambios';
  end if;
  perform privado.revisar_entrevista(e.organizacion_id, e.modalidad, p_inicia_en, e.sucursal_id, e.enlace);
  update public.entrevistas
     set inicia_en = p_inicia_en, estado = 'propuesta', cambios_horario = cambios_horario + 1, respuesta = null
   where id = e.id;
end;
$$;

-- El candidato confirma, pide otro horario o cancela.
create function public.responder_entrevista(p_id uuid, p_respuesta text, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.entrevistas%rowtype;
begin
  select x.* into e from public.entrevistas x join public.postulaciones p on p.id = x.postulacion_id
   where x.id = p_id and p.candidato_id = auth.uid() and privado.rol_actual() = 'candidato'
     for update of x;
  if e.id is null then
    raise exception 'No encontramos esa entrevista' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if p_respuesta not in ('confirmada', 'cambio_pedido', 'cancelada')
     or e.estado not in ('propuesta', 'confirmada', 'cambio_pedido')
     or (p_respuesta = 'confirmada' and (e.estado <> 'propuesta' or e.inicia_en <= now())) then
    raise exception 'Esa entrevista ya no se puede cambiar'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  -- Con la empresa o la sucursal en pausa no se confirma: no se comparte el contacto ni se acude.
  if p_respuesta = 'confirmada' and exists (
    select 1
      from public.postulaciones p
      join public.vacantes v on v.id = p.vacante_id
      join public.organizaciones em on em.id = v.organizacion_id
      join public.sucursales s on s.id = v.sucursal_id
     where p.id = e.postulacion_id
       and (em.estado_seguridad <> 'normal' or s.estado_seguridad <> 'normal' or v.estado_seguridad <> 'normal')
  ) then
    raise exception 'Esta entrevista está en pausa. No acudas hasta que te avisemos'
      using errcode = 'check_violation', hint = 'empresa_pausada';
  end if;
  update public.entrevistas
     set estado = p_respuesta,
         respuesta = nullif(btrim(p_nota), ''),
         confirmada_en = case when p_respuesta = 'confirmada' then coalesce(confirmada_en, now()) else confirmada_en end
   where id = e.id;
end;
$$;

-- La empresa la cancela o anota cómo terminó. "No se presentó" se queda en este proceso.
create function public.terminar_entrevista(p_id uuid, p_estado text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.entrevistas%rowtype;
begin
  select x.* into e from public.entrevistas x join public.postulaciones p on p.id = x.postulacion_id
   where x.id = p_id and privado.atiendo_vacante(p.vacante_id) for update of x;
  if e.id is null then
    raise exception 'No encontramos esa entrevista' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if not (
    (p_estado = 'cancelada' and e.estado in ('propuesta', 'confirmada', 'cambio_pedido'))
    or (p_estado in ('realizada', 'no_se_presento') and e.estado = 'confirmada' and e.inicia_en <= now())
  ) then
    raise exception 'Esa entrevista ya no se puede cambiar así'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  update public.entrevistas set estado = p_estado where id = e.id;
end;
$$;

---------------------------------------------------------------------------------------------------
-- CV, contacto y video
---------------------------------------------------------------------------------------------------

-- El CV de un postulante, sin celular ni correo. Anota quién lo abrió (una vez por hora).
create function public.abrir_cv(p_postulacion_id uuid)
returns table (
  perfil_id uuid, sector text, foto_path text, municipio text, puesto_deseado text, resumen text,
  sueldo_min integer, sueldo_max integer, turnos text[], habilidades text[], idiomas text[],
  disponibilidad text, sin_experiencia boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
begin
  select po.id, po.candidato_id, po.organizacion_id, v.sucursal_id into p
    from public.postulaciones po join public.vacantes v on v.id = po.vacante_id
   where po.id = p_postulacion_id and po.estado <> 'retirada' and privado.atiendo_vacante(po.vacante_id);
  if p.id is null then
    return;
  end if;

  insert into public.vistas_perfil (organizacion_id, sucursal_id, usuario_id, candidato_id, origen, postulacion_id)
  select p.organizacion_id, p.sucursal_id, auth.uid(), p.candidato_id, 'postulacion', p.id
   where not exists (
     select 1 from public.vistas_perfil vp
      where vp.usuario_id = auth.uid() and vp.postulacion_id = p.id and vp.creado_en > now() - interval '1 hour'
   );

  return query
    select c.perfil_id, c.sector, c.foto_path, c.municipio, c.puesto_deseado, c.resumen, c.sueldo_min,
           c.sueldo_max, c.turnos, c.habilidades, c.idiomas, c.disponibilidad, c.sin_experiencia
      from public.candidatos c where c.perfil_id = p.candidato_id;
end;
$$;

-- Lo mínimo de cada postulante para la bandeja. No cuenta como abrir el CV.
create function public.resumen_postulantes(p_vacante_id uuid)
returns table (
  perfil_id uuid, municipio text, puesto_deseado text, foto_path text, sin_experiencia boolean,
  cumple_descarte boolean, respuestas_descarte jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.perfil_id, c.municipio, c.puesto_deseado, c.foto_path, c.sin_experiencia,
         p.cumple_descarte, p.respuestas_descarte
    from public.postulaciones p
    join public.candidatos c on c.perfil_id = p.candidato_id
   where p.vacante_id = p_vacante_id
     and p.estado <> 'retirada'
     and privado.atiendo_vacante(p_vacante_id)
   order by p.coincidencia desc, p.creado_en
   limit 500
$$;

-- RN-29: celular y correo, solo si el candidato confirmó una entrevista de esta postulación.
create function public.contacto_de_postulante(p_postulacion_id uuid)
returns table (celular text, correo text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.celular, u.email::text
    from public.postulaciones p
    left join public.candidato_contacto c on c.candidato_id = p.candidato_id
    join auth.users u on u.id = p.candidato_id
   where p.id = p_postulacion_id
     and p.estado <> 'retirada'
     and privado.atiendo_vacante(p.vacante_id)
     and exists (
       select 1 from public.entrevistas e where e.postulacion_id = p.id and e.confirmada_en is not null
     )
$$;

-- El identificador del video en Stream: el candidato ve el suyo; la empresa, desde "En revisión".
create function public.video_de_postulacion(p_postulacion_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.video_uid
    from public.postulaciones p
   where p.id = p_postulacion_id
     and (
       privado.es_admin()
       or (privado.rol_actual() = 'candidato' and p.candidato_id = auth.uid())
       or (p.estado <> 'retirada' and privado.atiendo_vacante(p.vacante_id) and exists (
             select 1 from public.postulacion_eventos ev
              where ev.postulacion_id = p.id and ev.a_estado = 'en_revision'
          ))
     )
$$;

---------------------------------------------------------------------------------------------------
-- Dos funciones de C (D-026) con su texto original y estos cambios:
--   postularme                   no acepta vacantes pausadas por reporte, de una sucursal o empresa en
--                                pausa, ni con el plan vencido
--   cambiar_estado_postulacion   la empresa solo mueve las de sus sucursales y con plan (pista nueva:
--                                solo_lectura); al retirar o descartar se cancelan sus entrevistas
---------------------------------------------------------------------------------------------------
create or replace function public.postularme(p_vacante_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  vacante public.vacantes%rowtype;
  nueva uuid;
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

  begin
    insert into public.postulaciones (candidato_id, vacante_id, organizacion_id, coincidencia)
    values (yo, vacante.id, vacante.organizacion_id, privado.calcular_coincidencia(yo, vacante.id))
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

create or replace function public.cambiar_estado_postulacion(
  p_postulacion_id uuid,
  p_nuevo_estado text,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  mi_rol public.rol_usuario := privado.rol_actual();
  p public.postulaciones%rowtype;
  como text;
  nota text := nullif(btrim(p_nota), '');
  permitida boolean;
begin
  if yo is null then
    raise exception 'No tienes permiso para cambiar esta postulación'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  select * into p from public.postulaciones where id = p_postulacion_id for update;

  como := case
    when p.id is null then null
    when mi_rol = 'candidato' and p.candidato_id = yo then 'candidato'
    when mi_rol = 'empresa' and privado.atiendo_vacante(p.vacante_id) then 'empresa'
    when privado.es_admin() then 'admin'
  end;
  if como is null then
    raise exception 'No tienes permiso para cambiar esta postulación'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  if nota is not null and char_length(nota) > 500 then
    raise exception 'La nota puede tener hasta 500 caracteres'
      using errcode = 'string_data_right_truncation', hint = 'nota_larga';
  end if;

  -- Quién puede pedir qué: el candidato solo retira; la empresa y el admin mueven el embudo.
  if (como = 'candidato') <> (p_nuevo_estado = 'retirada') then
    raise exception 'No tienes permiso para pasar la postulación a %', p_nuevo_estado
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  if como = 'empresa' and privado.solo_lectura(p.organizacion_id) then
    raise exception 'Tu plan terminó: puedes ver, pero ya no mover postulantes'
      using errcode = 'check_violation', hint = 'solo_lectura';
  end if;

  permitida := case p_nuevo_estado
    when 'vista' then p.estado = 'enviada'
    when 'en_revision' then p.estado = 'vista'
    when 'entrevista' then p.estado = 'en_revision'
    when 'contratado' then p.estado = 'entrevista'
    when 'descartado' then p.estado in ('enviada', 'vista', 'en_revision', 'entrevista')
    when 'retirada' then p.estado in ('enviada', 'vista', 'en_revision', 'entrevista')
    else false
  end;
  if not permitida then
    raise exception 'No se puede pasar la postulación de % a %', p.estado, p_nuevo_estado
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  perform set_config('inarimex.cambiando_estado_postulacion', 'si', true);
  update public.postulaciones set estado = p_nuevo_estado where id = p.id;
  perform set_config('inarimex.cambiando_estado_postulacion', '', true);

  insert into public.postulacion_eventos (postulacion_id, de_estado, a_estado, nota, actor_id, actor_rol)
  values (p.id, p.estado, p_nuevo_estado, nota, yo, mi_rol);

  -- Si el proceso terminó, sus entrevistas pendientes se cancelan.
  if p_nuevo_estado in ('retirada', 'descartado') then
    update public.entrevistas set estado = 'cancelada'
     where postulacion_id = p.id and estado in ('propuesta', 'confirmada', 'cambio_pedido');
  end if;

  -- Sin la nota: puede traer datos personales (RNF-38).
  perform privado.registrar_auditoria(
    'postulacion.cambiar_estado',
    'postulacion',
    p.id::text,
    jsonb_build_object('de', p.estado, 'a', p_nuevo_estado)
  );
end;
$$;

---------------------------------------------------------------------------------------------------
-- mis_postulaciones (A, D-027): el nombre incluye la sucursal, y una vacante en pausa ya no sale como
-- abierta. Devuelve las mismas columnas.
---------------------------------------------------------------------------------------------------
create or replace function public.mis_postulaciones()
returns table(id uuid, vacante_id uuid, estado text, coincidencia smallint, creado_en timestamptz, actualizado_en timestamptz, titulo text, empresa_nombre text, municipio text, sueldo_min integer, sueldo_max integer, turno text, vacante_abierta boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.vacante_id,
    p.estado,
    p.coincidencia,
    p.creado_en,
    p.actualizado_en,
    v.titulo,
    -- "Señor Frog's" si la sucursal tiene nombre propio; si no, "Hospital Jardín Neza".
    coalesce(s.nombre_propio, concat_ws(' ', e.nombre_comercial, s.nombre_corto)),
    v.municipio,
    v.sueldo_min,
    v.sueldo_max,
    v.turno,
    coalesce(v.estado = 'publicada' and v.estado_seguridad = 'normal' and v.vence_en > now()
             and v.sucursal_id not in (select privado.sucursales_ocultas()), false)
  from public.postulaciones p
  join public.vacantes v on v.id = p.vacante_id
  join public.organizaciones e on e.id = p.organizacion_id
  join public.sucursales s on s.id = v.sucursal_id
  where p.candidato_id = auth.uid()
    and privado.rol_actual() = 'candidato'
  order by p.actualizado_en desc
$$;

---------------------------------------------------------------------------------------------------
-- RLS
---------------------------------------------------------------------------------------------------
alter table public.vistas_perfil enable row level security;
alter table public.entrevistas enable row level security;

revoke all on public.vistas_perfil, public.entrevistas from anon, authenticated;
grant select on public.vistas_perfil, public.entrevistas to authenticated;

create policy "vistas_perfil: el dueño ve quién abrió qué CV"
on public.vistas_perfil for select to authenticated
using (organizacion_id = (select privado.mi_organizacion()) and (select privado.mi_rol_en_organizacion()) = 'dueno');

create policy "vistas_perfil: admin lee todas"
on public.vistas_perfil for select to authenticated
using ((select privado.es_admin()));

-- Se ven si se ve la postulación (la subconsulta pasa por sus políticas): el candidato las suyas, el
-- equipo las de sus sucursales activas y el admin todas.
create policy "entrevistas: se ven con su postulación"
on public.entrevistas for select to authenticated
using (exists (select 1 from public.postulaciones p where p.id = postulacion_id));

---------------------------------------------------------------------------------------------------
-- Cierre
---------------------------------------------------------------------------------------------------
revoke all on function
  privado.atiendo_vacante(uuid), privado.solo_lectura(uuid), privado.enlace_de_video_valido(text),
  privado.revisar_entrevista(uuid, text, timestamptz, uuid, text)
  from public, anon, authenticated;
grant execute on function privado.atiendo_vacante(uuid) to authenticated;

revoke all on function
  public.agendar_entrevista(uuid, text, timestamptz, uuid, text, text, text, integer),
  public.reprogramar_entrevista(uuid, timestamptz), public.responder_entrevista(uuid, text, text),
  public.terminar_entrevista(uuid, text), public.abrir_cv(uuid), public.resumen_postulantes(uuid),
  public.contacto_de_postulante(uuid), public.video_de_postulacion(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.agendar_entrevista(uuid, text, timestamptz, uuid, text, text, text, integer),
  public.reprogramar_entrevista(uuid, timestamptz), public.responder_entrevista(uuid, text, text),
  public.terminar_entrevista(uuid, text), public.abrir_cv(uuid), public.resumen_postulantes(uuid),
  public.contacto_de_postulante(uuid), public.video_de_postulacion(uuid)
  to authenticated;
