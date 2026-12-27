-- Parte B · Fase 3: mensajes por postulación (RF-115). La tabla no estaba asignada a ninguna parte
-- (EMPRESA-CIERRE §9, punto 9); la construye B. Ver REQUERIMIENTOS RF-44, EMPRESA-CIERRE 4.1 y D-083
-- (de ahí sale el patrón de a quién avisar en la empresa).
--
-- Reglas que deja esta migración:
--   * Un hilo por postulación. Escriben el candidato (la suya) y el equipo que atiende la sucursal.
--     Nadie escribe directo en `mensajes`: solo `public.enviar_mensaje`, que saca al autor de la
--     sesión (auth.uid()), nunca del navegador.
--   * El contacto NO se comparte aquí (RN-29): los mensajes son solo texto. Si un mensaje trae un
--     teléfono, un correo, un enlace o "WhatsApp" antes de una entrevista confirmada, se marca
--     `alerta_contacto` para que la pantalla avise; **no se bloquea** (EMPRESA-CIERRE 4.1).
--   * Con la sucursal, la empresa o la vacante en pausa por seguridad, el hilo se congela: nadie
--     escribe (EMPRESA-CIERRE 3.3). La empresa además deja de verlo (RLS de `postulaciones`).
--   * Un mensaje nuevo avisa por correo a quien no lo escribió (NT-47), sin nombres del lado empresa.

---------------------------------------------------------------------------------------------------
-- mensajes
---------------------------------------------------------------------------------------------------
create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  postulacion_id uuid not null references public.postulaciones (id) on delete cascade,
  -- Copia para RLS por organización y para el borrado en cascada de una empresa cerrada.
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  autor_id uuid references public.perfiles (id) on delete set null,
  autor_rol text not null check (autor_rol in ('candidato', 'empresa')),
  texto text not null check (char_length(btrim(texto)) between 1 and 2000),
  -- El filtro de contacto avisó (no bloquea). Solo para que la pantalla lo recuerde.
  alerta_contacto boolean not null default false,
  leido_candidato_en timestamptz,
  leido_empresa_en timestamptz,
  creado_en timestamptz not null default now()
);

comment on table public.mensajes is
  'Parte B. Hilo por postulación (RF-115). Se escribe solo con public.enviar_mensaje.';
create index mensajes_postulacion on public.mensajes (postulacion_id, creado_en);
create index mensajes_organizacion on public.mensajes (organizacion_id);

---------------------------------------------------------------------------------------------------
-- parece_contacto: ¿el texto trae teléfono, correo, enlace o "WhatsApp"? Solo para avisar.
--   * 10 dígitos seguidos (con espacios, guiones o paréntesis en medio) → teléfono.
--   * algo@algo.algo → correo.
--   * http(s):// o www. o dominio.tld/… → enlace.
--   * "whatsapp", "wasap", "wa.me", "telegram" → apps de mensajería.
---------------------------------------------------------------------------------------------------
create function privado.parece_contacto(p_texto text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    -- 10 dígitos, aunque los separen con espacios, guiones o puntos
    regexp_replace(p_texto, '\D', '', 'g') ~ '\d{10}'
    or p_texto ~* '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[a-z]{2,}'
    or p_texto ~* '(https?://|www\.|\y[[:alnum:]-]+\.(com|mx|net|org|io|co)\y)'
    or p_texto ~* '\y(whats\s?app|wasap|wa\.me|telegram|t\.me)\y'
$$;

---------------------------------------------------------------------------------------------------
-- enviar_mensaje: el candidato de la postulación o el equipo que atiende la sucursal manda un
-- mensaje. Devuelve el id. Errores (código / pista):
--   42501 / sin_permiso        no es su postulación ni atiende esa vacante
--   23514 / hilo_cerrado       la postulación se retiró o está en pausa por seguridad
--   22001 / mensaje_largo      más de 2000 caracteres
--   23514 / mensaje_vacio      solo espacios
---------------------------------------------------------------------------------------------------
create function public.enviar_mensaje(p_postulacion_id uuid, p_texto text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  mi_rol public.rol_usuario := privado.rol_actual();
  p record;
  autor text;
  texto text := btrim(p_texto);
  confirmada boolean;
  alerta boolean;
  nuevo uuid;
  referencia text;
begin
  select po.id, po.candidato_id, po.organizacion_id, po.estado, po.vacante_id,
         v.sucursal_id, v.titulo, o.nombre_comercial,
         (o.estado_seguridad <> 'normal' or s.estado_seguridad <> 'normal'
          or v.estado_seguridad <> 'normal') as en_pausa
    into p
    from public.postulaciones po
    join public.vacantes v on v.id = po.vacante_id
    join public.organizaciones o on o.id = po.organizacion_id
    join public.sucursales s on s.id = v.sucursal_id
   where po.id = p_postulacion_id;

  autor := case
    when p.id is null then null
    when mi_rol = 'candidato' and p.candidato_id = yo then 'candidato'
    when mi_rol = 'empresa' and privado.atiendo_vacante(p.vacante_id) then 'empresa'
  end;
  if autor is null then
    raise exception 'No encontramos esa postulación'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  if p.estado = 'retirada' or p.en_pausa then
    raise exception 'Este hilo está cerrado'
      using errcode = 'check_violation', hint = 'hilo_cerrado';
  end if;

  if texto = '' then
    raise exception 'Escribe un mensaje'
      using errcode = 'check_violation', hint = 'mensaje_vacio';
  end if;
  if char_length(texto) > 2000 then
    raise exception 'El mensaje puede tener hasta 2000 caracteres'
      using errcode = 'string_data_right_truncation', hint = 'mensaje_largo';
  end if;

  -- Antes de una entrevista confirmada, avisamos si el texto parece datos de contacto.
  select exists (
    select 1 from public.entrevistas e where e.postulacion_id = p.id and e.confirmada_en is not null
  ) into confirmada;
  alerta := not confirmada and privado.parece_contacto(texto);

  insert into public.mensajes (postulacion_id, organizacion_id, autor_id, autor_rol, texto, alerta_contacto)
  values (p.id, p.organizacion_id, yo, autor, texto, alerta)
  returning id into nuevo;

  -- Aviso al otro lado. Se juntan en uno: si ya hay uno pendiente para ese destinatario, se reemplaza.
  if autor = 'empresa' then
    referencia := 'mensaje:' || p.id || ':candidato';
    perform privado.cancelar_correos(referencia);
    perform privado.encolar_correo('mensaje_nuevo', p.candidato_id, null,
      jsonb_build_object('id', p.id, 'titulo', p.titulo, 'empresa', p.nombre_comercial, 'de', 'empresa'),
      referencia, now() + interval '5 minutes');
  else
    referencia := 'mensaje:' || p.id || ':empresa';
    perform privado.cancelar_correos(referencia);
    -- A quienes atienden la sucursal; si no hay nadie asignado, a los dueños (como en D-083). Sin nombres.
    perform privado.encolar_correo('mensaje_nuevo', quien, null,
      jsonb_build_object('id', p.id, 'titulo', p.titulo, 'de', 'candidato', 'vacante', p.vacante_id),
      referencia, now() + interval '5 minutes')
    from (
      with asignados as (
        select ms.perfil_id from public.miembro_sucursales ms
         where ms.sucursal_id = p.sucursal_id and ms.organizacion_id = p.organizacion_id
      )
      select perfil_id as quien from asignados
      union
      select m.perfil_id from public.miembros m
       where m.organizacion_id = p.organizacion_id and m.rol = 'dueno'
         and not exists (select 1 from asignados)
    ) destinatarios;
  end if;

  return nuevo;
end;
$$;

comment on function public.enviar_mensaje(uuid, text) is
  'Parte B. Único camino para escribir en un hilo de postulación (RF-115).';

---------------------------------------------------------------------------------------------------
-- marcar_mensajes_leidos: marca como leídos los mensajes que el otro lado me escribió.
---------------------------------------------------------------------------------------------------
create function public.marcar_mensajes_leidos(p_postulacion_id uuid)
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
begin
  select * into p from public.postulaciones where id = p_postulacion_id;
  como := case
    when p.id is null then null
    when mi_rol = 'candidato' and p.candidato_id = yo then 'candidato'
    when mi_rol = 'empresa' and privado.atiendo_vacante(p.vacante_id) then 'empresa'
  end;
  if como is null then
    return;
  end if;
  if como = 'empresa' then
    update public.mensajes set leido_empresa_en = now()
     where postulacion_id = p.id and autor_rol = 'candidato' and leido_empresa_en is null;
  else
    update public.mensajes set leido_candidato_en = now()
     where postulacion_id = p.id and autor_rol = 'empresa' and leido_candidato_en is null;
  end if;
end;
$$;

---------------------------------------------------------------------------------------------------
-- Tipo de correo nuevo (D-081): se agrega a la lista, conservando los que ya existen.
---------------------------------------------------------------------------------------------------
alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo'
));

-- `mensaje_nuevo` se puede apagar: es de la categoría que ya existe para cada lado.
create or replace function privado.categoria_de_correo(p_tipo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_tipo
    when 'postulacion_movida' then 'postulaciones'
    when 'postulantes_nuevos' then 'postulantes'
    when 'mensaje_nuevo' then 'postulaciones'
  end
$$;

---------------------------------------------------------------------------------------------------
-- RLS. El hilo se ve si se ve la postulación (la subconsulta pasa por sus políticas): el candidato
-- el suyo, el equipo el de sus sucursales activas y el admin todos.
---------------------------------------------------------------------------------------------------
alter table public.mensajes enable row level security;
revoke all on public.mensajes from anon, authenticated, service_role;
grant select on public.mensajes to authenticated;

create policy "mensajes: se ven con su postulación"
on public.mensajes for select to authenticated
using (exists (select 1 from public.postulaciones p where p.id = postulacion_id));

---------------------------------------------------------------------------------------------------
-- Cierre
---------------------------------------------------------------------------------------------------
revoke all on function privado.parece_contacto(text) from public, anon, authenticated, service_role;
revoke all on function
  public.enviar_mensaje(uuid, text), public.marcar_mensajes_leidos(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.enviar_mensaje(uuid, text), public.marcar_mensajes_leidos(uuid)
  to authenticated;
