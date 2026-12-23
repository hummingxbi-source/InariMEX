-- Parte C: cola de correos de aviso (ARQUITECTURA 7, ADR-010) y los tres primeros avisos de empresa:
-- NT-32 (resultado de la verificación), NT-33 (invitación al equipo) y NT-34 (piden acceso). Ver D-081.

---------------------------------------------------------------------------------------------------
-- correo_outbox: un renglón por correo. Se escribe en la misma transacción del cambio que lo origina
-- y lo vacía el Worker cada minuto. Nadie la lee desde la app: solo las funciones de abajo.
-- A quien ya tiene cuenta se le guarda el perfil, no el correo: si lo cambia, le llega al nuevo; si
-- borra su cuenta, el aviso se va con ella.
---------------------------------------------------------------------------------------------------
create table public.correo_outbox (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in (
    'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado'
  )),
  perfil_id uuid references auth.users (id) on delete cascade,
  correo text check (char_length(correo) <= 254),
  datos jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object'),
  -- De qué salió ("invitacion:<id>"), para cancelar lo que deja de tener sentido.
  referencia text,
  estado text not null default 'pendiente' check (estado in (
    'pendiente', 'enviando', 'enviado', 'fallido', 'cancelado'
  )),
  intentos smallint not null default 0,
  -- Desde cuándo se puede (o se puede volver a) intentar.
  enviar_desde timestamptz not null default now(),
  proveedor_id text,
  -- Código corto del fallo, nunca el correo ni la respuesta completa del proveedor.
  ultimo_error text check (char_length(ultimo_error) <= 100),
  creado_en timestamptz not null default now(),
  terminado_en timestamptz,
  constraint correo_outbox_un_destino check (num_nonnulls(perfil_id, correo) = 1)
);

comment on table public.correo_outbox is
  'Parte C. Correos de aviso por enviar. Los terminados se borran a los 30 días.';
create index correo_outbox_por_enviar on public.correo_outbox (enviar_desde)
  where estado in ('pendiente', 'enviando');
create index correo_outbox_referencia on public.correo_outbox (referencia) where estado = 'pendiente';
create index correo_outbox_perfil on public.correo_outbox (perfil_id);
create index correo_outbox_correo on public.correo_outbox (correo, creado_en) where correo is not null;
create index correo_outbox_terminados on public.correo_outbox (terminado_en) where terminado_en is not null;

alter table public.correo_outbox enable row level security;
revoke all on public.correo_outbox from public, anon, authenticated, service_role;

---------------------------------------------------------------------------------------------------
-- Encolar y cancelar. Las llaman funciones y disparadores; nunca la app.
---------------------------------------------------------------------------------------------------
create function privado.encolar_correo(
  p_tipo text,
  p_perfil_id uuid,
  p_correo text,
  p_datos jsonb,
  p_referencia text default null,
  p_enviar_desde timestamptz default now()
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.correo_outbox (tipo, perfil_id, correo, datos, referencia, enviar_desde)
  values (p_tipo, p_perfil_id, p_correo, p_datos, p_referencia, p_enviar_desde)
$$;

create function privado.cancelar_correos(p_referencia text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.correo_outbox set estado = 'cancelado', terminado_en = now()
   where referencia = p_referencia and estado = 'pendiente'
$$;

---------------------------------------------------------------------------------------------------
-- NT-32: se resolvió la verificación. A los dueños de la cuenta, con el motivo que ya ven en la app.
---------------------------------------------------------------------------------------------------
create function privado.avisar_verificacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.encolar_correo(
    'verificacion_resuelta', m.perfil_id, null,
    jsonb_build_object(
      'empresa', o.nombre_comercial,
      'que', case when new.sucursal_id is not null then 'sucursal'
                  when new.rfc_id is not null then 'rfc' else 'empresa' end,
      'sucursal', (select coalesce(s.nombre_propio, s.nombre_corto)
                     from public.sucursales s where s.id = new.sucursal_id),
      'resultado', new.resultado,
      'motivo', case when new.resultado <> 'aprobada' then new.nota end
    ),
    'verificacion:' || new.id
  )
    from public.miembros m
    join public.organizaciones o on o.id = m.organizacion_id
   where m.organizacion_id = new.organizacion_id and m.rol = 'dueno';
  return null;
end;
$$;

create trigger avisar_verificacion
  after insert on public.verificaciones
  for each row
  when (new.tipo = 'resolucion' and new.resultado in ('aprobada', 'correccion_pedida', 'rechazada'))
  execute function privado.avisar_verificacion();

---------------------------------------------------------------------------------------------------
-- NT-33: invitación al equipo. Es el único correo que va a una dirección que escribe un usuario, así
-- que tiene freno: solo empresas verificadas, un tope diario por empresa y otro por dirección. Pasado
-- el tope la invitación sirve igual; solo no sale el correo.
---------------------------------------------------------------------------------------------------
create function privado.avisar_invitacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa text;
begin
  select o.nombre_comercial into v_empresa
    from public.organizaciones o
   where o.id = new.organizacion_id and o.estado_verificacion = 'verificada';
  if v_empresa is null
     or (select count(*) from public.invitaciones_equipo i
          where i.organizacion_id = new.organizacion_id and i.creado_en > now() - interval '1 day')
        > privado.ajuste_numero('correo_invitaciones_por_dia', 20)
     or (select count(*) from public.correo_outbox c
          where c.correo = new.correo and c.creado_en > now() - interval '1 day')
        >= privado.ajuste_numero('correo_por_direccion_por_dia', 3) then
    return null;
  end if;
  perform privado.encolar_correo(
    'invitacion_equipo', null, new.correo,
    jsonb_build_object(
      'empresa', v_empresa,
      'sucursal', (select coalesce(s.nombre_propio, s.nombre_corto)
                     from public.sucursales s where s.id = new.sucursal_id),
      'rol', new.rol
    ),
    'invitacion:' || new.id
  );
  return null;
end;
$$;

create trigger avisar_invitacion
  after insert on public.invitaciones_equipo
  for each row when (new.estado = 'enviada')
  execute function privado.avisar_invitacion();

---------------------------------------------------------------------------------------------------
-- NT-34: alguien pide acceso. Aviso al momento y recordatorios al día 1 y al 3, que se cancelan en
-- cuanto se resuelve.
---------------------------------------------------------------------------------------------------
create function privado.avisar_solicitud_acceso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.encolar_correo(
    'acceso_solicitado', m.perfil_id, null,
    jsonb_build_object('empresa', o.nombre_comercial, 'persona', p.nombre, 'recordatorio', d.dia > 0),
    'solicitud:' || new.id,
    now() + make_interval(days => d.dia)
  )
    from public.miembros m
    join public.organizaciones o on o.id = m.organizacion_id
    join public.perfiles p on p.id = new.perfil_id
    cross join (values (0), (1), (3)) as d (dia)
   where m.organizacion_id = new.organizacion_id and m.rol = 'dueno';
  return null;
end;
$$;

create trigger avisar_solicitud_acceso
  after insert on public.solicitudes_acceso
  for each row when (new.estado = 'pendiente')
  execute function privado.avisar_solicitud_acceso();

-- Se canceló, se aceptó o se borró: lo que no ha salido ya no sale. El prefijo llega como argumento.
create function privado.cancelar_avisos_de()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.cancelar_correos(tg_argv[0] || ':' || old.id);
  return null;
end;
$$;

create trigger cancelar_avisos_al_cambiar
  after update of estado on public.invitaciones_equipo
  for each row when (old.estado = 'enviada' and new.estado <> 'enviada')
  execute function privado.cancelar_avisos_de('invitacion');
create trigger cancelar_avisos_al_borrar
  after delete on public.invitaciones_equipo
  for each row execute function privado.cancelar_avisos_de('invitacion');
create trigger cancelar_avisos_al_cambiar
  after update of estado on public.solicitudes_acceso
  for each row when (old.estado = 'pendiente' and new.estado <> 'pendiente')
  execute function privado.cancelar_avisos_de('solicitud');
create trigger cancelar_avisos_al_borrar
  after delete on public.solicitudes_acceso
  for each row execute function privado.cancelar_avisos_de('solicitud');

---------------------------------------------------------------------------------------------------
-- Lo que usa el Worker con la llave de servicio.
-- tomar_correos aparta un lote. Si el Worker se cae a medio envío, el correo vuelve a la fila a los
-- 10 minutos. Son 6 intentos en unas 9 horas; el proveedor no repite uno con el mismo id en 24.
---------------------------------------------------------------------------------------------------
create function public.tomar_correos(p_limite integer default 20)
returns table (id uuid, tipo text, correo text, datos jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.correo_outbox c where c.terminado_en < now() - interval '30 days';
  -- Un aviso de hace días confunde más de lo que ayuda (por ejemplo, si el envío estuvo apagado).
  update public.correo_outbox c
     set estado = 'fallido', terminado_en = now(),
         ultimo_error = case when c.intentos >= 6 then coalesce(c.ultimo_error, 'sin_respuesta') else 'caducado' end
   where c.estado in ('pendiente', 'enviando') and c.enviar_desde <= now()
     and (c.intentos >= 6 or c.enviar_desde < now() - interval '3 days');

  return query
  with lote as (
    select c.id from public.correo_outbox c
     where c.estado in ('pendiente', 'enviando') and c.enviar_desde <= now()
     order by c.enviar_desde
     limit least(greatest(p_limite, 1), 50)
     for update skip locked
  ), tomados as (
    update public.correo_outbox c
       set estado = 'enviando', intentos = c.intentos + 1, enviar_desde = now() + interval '10 minutes'
      from lote where c.id = lote.id
    returning c.id, c.tipo, c.perfil_id, c.correo, c.datos
  )
  select t.id, t.tipo, coalesce(t.correo, u.email::text), t.datos
    from tomados t left join auth.users u on u.id = t.perfil_id;
end;
$$;

create function public.correo_enviado(p_id uuid, p_proveedor_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.correo_outbox
     set estado = 'enviado', proveedor_id = p_proveedor_id, ultimo_error = null, terminado_en = now()
   where id = p_id and estado = 'enviando'
$$;

-- p_definitivo: repetirlo daría lo mismo (por ejemplo, la dirección no existe).
create function public.correo_fallido(p_id uuid, p_error text, p_definitivo boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.correo_outbox
     set estado = case when p_definitivo or intentos >= 6 then 'fallido' else 'pendiente' end,
         terminado_en = case when p_definitivo or intentos >= 6 then now() end,
         ultimo_error = left(p_error, 100),
         enviar_desde = now() + (array[1, 5, 30, 120, 360])[least(intentos, 5)] * interval '1 minute'
   where id = p_id and estado = 'enviando'
$$;

revoke all on function
  privado.encolar_correo(text, uuid, text, jsonb, text, timestamptz), privado.cancelar_correos(text),
  privado.avisar_verificacion(), privado.avisar_invitacion(), privado.avisar_solicitud_acceso(),
  privado.cancelar_avisos_de(), public.tomar_correos(integer), public.correo_enviado(uuid, text),
  public.correo_fallido(uuid, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function
  public.tomar_correos(integer), public.correo_enviado(uuid, text), public.correo_fallido(uuid, text, boolean)
  to service_role;
