-- Parte C: avisos de postulaciones (NT-03, NT-04 y NT-10), preferencias y baja de un clic (RF-62).
-- Ver D-083.

---------------------------------------------------------------------------------------------------
-- preferencias_aviso: un renglón por persona y categoría que se puede apagar. Sin renglón = 'siempre'.
-- `baja` es la llave del enlace para dejar de recibirlos sin entrar a la app: solo sirve para eso.
---------------------------------------------------------------------------------------------------
create table public.preferencias_aviso (
  perfil_id uuid not null references public.perfiles (id) on delete cascade,
  categoria text not null check (categoria in ('postulaciones', 'postulantes')),
  frecuencia text not null default 'siempre' check (frecuencia in ('siempre', 'diario', 'nunca')),
  baja uuid not null unique default gen_random_uuid(),
  primary key (perfil_id, categoria),
  constraint preferencias_aviso_diario check (frecuencia <> 'diario' or categoria = 'postulantes')
);

comment on table public.preferencias_aviso is
  'Parte C. Qué correos no esenciales quiere cada quien. Se lee y se cambia solo con funciones.';
alter table public.preferencias_aviso enable row level security;
revoke all on public.preferencias_aviso from public, anon, authenticated, service_role;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos'
));

-- Categoría de los correos que se pueden apagar; nulo en los esenciales.
create function privado.categoria_de_correo(p_tipo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_tipo when 'postulacion_movida' then 'postulaciones' when 'postulantes_nuevos' then 'postulantes' end
$$;

-- Lo que eligió. Crea su renglón la primera vez, para que el correo ya lleve su enlace de baja.
create function privado.frecuencia_de_avisos(p_perfil_id uuid, p_categoria text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.preferencias_aviso (perfil_id, categoria) values (p_perfil_id, p_categoria)
  on conflict do nothing;
  return (select p.frecuencia from public.preferencias_aviso p
           where p.perfil_id = p_perfil_id and p.categoria = p_categoria);
end;
$$;

---------------------------------------------------------------------------------------------------
-- NT-10: llegó alguien. El primero del día sale al momento; los demás se juntan en un correo cada 2
-- horas. Con 'diario', uno solo a las 8:00 del centro de México. Sin nombres: van en la app.
---------------------------------------------------------------------------------------------------
create function privado.sumar_postulante(p_perfil_id uuid, p_vacante_id uuid, p_titulo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  frecuencia text := privado.frecuencia_de_avisos(p_perfil_id, 'postulantes');
  en_mexico timestamp := now() at time zone 'America/Mexico_City';
  previo record;
  ultimo timestamptz;
begin
  if frecuencia = 'nunca' then
    return;
  end if;
  -- Dos postulaciones a la vez no abren dos correos.
  perform pg_advisory_xact_lock(hashtextextended('postulantes:' || p_perfil_id::text, 0));

  -- El que todavía no sale. Uno que ya se intentó no se toca: el proveedor rechaza el mismo id con
  -- otro contenido.
  select c.id, c.datos -> 'vacantes' as vacantes into previo
    from public.correo_outbox c
   where c.perfil_id = p_perfil_id and c.tipo = 'postulantes_nuevos' and c.estado = 'pendiente' and c.intentos = 0
   for update;
  if previo.id is not null then
    update public.correo_outbox set datos = jsonb_build_object('vacantes', (
      case when previo.vacantes @> jsonb_build_array(jsonb_build_object('id', p_vacante_id)) then (
        select jsonb_agg(case when x.v ->> 'id' = p_vacante_id::text
                              then jsonb_set(x.v, '{nuevos}', to_jsonb((x.v ->> 'nuevos')::int + 1))
                              else x.v end order by x.n)
          from jsonb_array_elements(previo.vacantes) with ordinality as x (v, n)
      ) else previo.vacantes || jsonb_build_object('id', p_vacante_id, 'titulo', p_titulo, 'nuevos', 1) end
    )) where id = previo.id;
    return;
  end if;

  select max(coalesce(c.terminado_en, c.creado_en)) into ultimo
    from public.correo_outbox c
   where c.perfil_id = p_perfil_id and c.tipo = 'postulantes_nuevos' and c.estado <> 'cancelado';
  perform privado.encolar_correo(
    'postulantes_nuevos', p_perfil_id, null,
    jsonb_build_object('vacantes', jsonb_build_array(
      jsonb_build_object('id', p_vacante_id, 'titulo', p_titulo, 'nuevos', 1)
    )),
    null,
    case
      when frecuencia = 'diario' then
        (date_trunc('day', en_mexico) + interval '8 hours'
          + case when en_mexico::time >= time '08:00' then interval '1 day' else interval '0' end)
        at time zone 'America/Mexico_City'
      when (ultimo at time zone 'America/Mexico_City')::date = en_mexico::date then
        greatest(now(), ultimo + interval '2 hours')
      else now()
    end
  );
end;
$$;

---------------------------------------------------------------------------------------------------
-- Un disparador para los tres, sobre el historial de postulaciones: ahí queda cada cambio, venga de la
-- función que venga.
---------------------------------------------------------------------------------------------------
create function privado.avisar_postulacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  quien uuid;
  datos jsonb;
  referencia text := 'postulacion:' || new.postulacion_id;
begin
  select po.candidato_id, v.id as vacante_id, v.titulo, v.municipio, v.sucursal_id, v.organizacion_id,
         o.nombre_comercial
    into p
    from public.postulaciones po
    join public.vacantes v on v.id = po.vacante_id
    join public.organizaciones o on o.id = v.organizacion_id
   where po.id = new.postulacion_id;
  datos := jsonb_build_object('id', new.postulacion_id, 'titulo', p.titulo, 'empresa', p.nombre_comercial);

  if new.a_estado = 'enviada' then
    perform privado.encolar_correo('postulacion_enviada', p.candidato_id, null,
      datos || jsonb_build_object('municipio', p.municipio));
    -- A quienes atienden la sucursal; si no hay nadie asignado, a los dueños. En orden, para que dos
    -- postulaciones a la vez no se esperen una a la otra.
    for quien in
      with asignados as (
        select ms.perfil_id from public.miembro_sucursales ms
         where ms.sucursal_id = p.sucursal_id and ms.organizacion_id = p.organizacion_id
      )
      select perfil_id from asignados
      union
      select m.perfil_id from public.miembros m
       where m.organizacion_id = p.organizacion_id and m.rol = 'dueno' and not exists (select 1 from asignados)
      order by 1
    loop
      perform privado.sumar_postulante(quien, p.vacante_id, p.titulo);
    end loop;

  -- NT-04: solo lo que le importa. "En revisión" no se avisa y no cancela nada.
  elsif new.a_estado <> 'en_revision' then
    -- Si la empresa la ve y la mueve enseguida, llega un solo correo con lo último.
    perform privado.cancelar_correos(referencia);
    if new.a_estado in ('vista', 'entrevista', 'descartado')
       and privado.frecuencia_de_avisos(p.candidato_id, 'postulaciones') <> 'nunca' then
      perform privado.encolar_correo('postulacion_movida', p.candidato_id, null,
        datos || jsonb_build_object('estado', new.a_estado), referencia, now() + interval '10 minutes');
    end if;
  end if;
  return null;
end;
$$;

create trigger avisar_postulacion
  after insert on public.postulacion_eventos
  for each row execute function privado.avisar_postulacion();

---------------------------------------------------------------------------------------------------
-- Preferencias, desde la app y desde el enlace del correo.
---------------------------------------------------------------------------------------------------
create function privado.poner_frecuencia(p_perfil_id uuid, p_categoria text, p_frecuencia text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.preferencias_aviso as p (perfil_id, categoria, frecuencia)
  values (p_perfil_id, p_categoria, p_frecuencia)
  on conflict (perfil_id, categoria) do update set frecuencia = excluded.frecuencia;
  if p_frecuencia = 'nunca' then
    update public.correo_outbox set estado = 'cancelado', terminado_en = now()
     where perfil_id = p_perfil_id and estado = 'pendiente' and privado.categoria_de_correo(tipo) = p_categoria;
  end if;
end;
$$;

-- La categoría que le toca a quien pregunta, con lo que eligió. Nada para un administrador.
create function public.mis_preferencias_avisos()
returns table (categoria text, frecuencia text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.categoria, coalesce(p.frecuencia, 'siempre')
    from (select case privado.rol_actual() when 'candidato' then 'postulaciones' when 'empresa' then 'postulantes' end) c (categoria)
    left join public.preferencias_aviso p on p.perfil_id = auth.uid() and p.categoria = c.categoria
   where c.categoria is not null
$$;

create function public.guardar_preferencia_avisos(p_categoria text, p_frecuencia text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.mis_preferencias_avisos() m where m.categoria = p_categoria) then
    raise exception 'Esos avisos no son de tu cuenta' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  perform privado.poner_frecuencia(auth.uid(), p_categoria, p_frecuencia);
end;
$$;

-- Devuelve la categoría que se apagó, o nulo si la llave no existe. Repetirla da lo mismo.
create function public.baja_de_avisos(p_baja uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
begin
  select x.perfil_id, x.categoria into p from public.preferencias_aviso x where x.baja = p_baja;
  if p.perfil_id is null then
    return null;
  end if;
  perform privado.poner_frecuencia(p.perfil_id, p.categoria, 'nunca');
  return p.categoria;
end;
$$;

---------------------------------------------------------------------------------------------------
-- tomar_correos: igual que antes, y ahora entrega la llave de baja de los correos que se pueden apagar.
---------------------------------------------------------------------------------------------------
drop function public.tomar_correos(integer);
create function public.tomar_correos(p_limite integer default 20)
returns table (id uuid, tipo text, correo text, datos jsonb, baja uuid)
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
  select t.id, t.tipo, coalesce(t.correo, u.email::text), t.datos, p.baja
    from tomados t
    left join auth.users u on u.id = t.perfil_id
    left join public.preferencias_aviso p
      on p.perfil_id = t.perfil_id and p.categoria = privado.categoria_de_correo(t.tipo);
end;
$$;

revoke all on function
  privado.categoria_de_correo(text), privado.frecuencia_de_avisos(uuid, text),
  privado.sumar_postulante(uuid, uuid, text), privado.avisar_postulacion(),
  privado.poner_frecuencia(uuid, text, text), public.mis_preferencias_avisos(),
  public.guardar_preferencia_avisos(text, text), public.baja_de_avisos(uuid), public.tomar_correos(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.mis_preferencias_avisos(), public.guardar_preferencia_avisos(text, text)
  to authenticated;
grant execute on function public.baja_de_avisos(uuid), public.tomar_correos(integer) to service_role;
