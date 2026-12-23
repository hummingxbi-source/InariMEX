-- D-103 · Invitar o aceptar a alguien en varias sucursales a la vez (por ejemplo, un reclutador de
-- Neza y Metepec). Antes se elegía una y las demás se agregaban al editar a la persona.
--
-- `sucursal_id` sigue siendo la primera (la usan la política del encargado y la cancelación); las
-- demás van en `sucursales_extra`. Se validan dos veces: al invitar (tienen que ser sucursales
-- activas de quien invita) y al aceptar (solo entran las que siguen activas en esa organización).

alter table public.invitaciones_equipo
  add column sucursales_extra uuid[] not null default '{}';
comment on column public.invitaciones_equipo.sucursales_extra is
  'Parte B. Sucursales además de sucursal_id (D-103). Validadas por invitar_equipo y aceptar_invitacion_equipo.';

---------------------------------------------------------------------------------------------------
-- Invitar
---------------------------------------------------------------------------------------------------
drop function public.invitar_equipo(text, text, uuid);

-- El dueño invita a cualquiera; el encargado, solo reclutadores de sus sucursales.
create function public.invitar_equipo(
  p_correo text,
  p_rol text,
  p_sucursal_id uuid default null,
  p_sucursales_extra uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  mi_rol text := privado.mi_rol_en_organizacion();
  mia uuid := privado.mi_organizacion();
  limpio text := lower(btrim(p_correo));
  extra uuid[] := coalesce(p_sucursales_extra, '{}');
  nueva uuid;
begin
  if mia is null or mi_rol = 'reclutador'
     or (mi_rol = 'encargado' and (p_rol <> 'reclutador' or p_sucursal_id is null))
     or (p_sucursal_id is not null and p_sucursal_id not in (select privado.mis_sucursales_activas()))
     or exists (select 1 from unnest(extra) x where x not in (select privado.mis_sucursales_activas())) then
    raise exception 'No puedes invitar a esa persona'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if (p_rol = 'dueno' or p_sucursal_id is null) and cardinality(extra) > 0 then
    raise exception 'El dueño ve todas las sucursales' using errcode = 'check_violation', hint = 'falta_sucursal';
  end if;
  -- Invitar otra vez al mismo correo reemplaza la anterior.
  update public.invitaciones_equipo set estado = 'cancelada'
   where organizacion_id = mia and correo = limpio and estado = 'enviada';
  insert into public.invitaciones_equipo (organizacion_id, sucursal_id, sucursales_extra, correo, rol, creada_por)
  values (
    mia, p_sucursal_id,
    coalesce((select array_agg(distinct x) from unnest(extra) x where x <> p_sucursal_id), '{}'),
    limpio, p_rol, auth.uid()
  )
  returning id into nueva;
  return nueva;
end;
$$;

-- El invitado ve todas sus sucursales, separadas por coma.
create or replace function public.mis_invitaciones_equipo()
returns table (id uuid, empresa_nombre text, sucursal_nombre text, rol text, vence_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, e.nombre_comercial,
         (select string_agg(coalesce(s.nombre_propio, s.nombre_corto), ', ' order by s.nombre_corto)
            from public.sucursales s
           where s.organizacion_id = i.organizacion_id
             and s.id = any(array_prepend(i.sucursal_id, i.sucursales_extra))),
         i.rol, i.vence_en
    from public.invitaciones_equipo i
    join public.organizaciones e on e.id = i.organizacion_id
    join auth.users u on u.id = auth.uid() and lower(u.email) = i.correo
   where i.estado = 'enviada' and i.vence_en > now() and privado.rol_actual() = 'empresa'
   order by i.creado_en desc
$$;

create or replace function public.aceptar_invitacion_equipo(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  i public.invitaciones_equipo%rowtype;
begin
  if privado.rol_actual() is distinct from 'empresa' then
    raise exception 'Usa una cuenta de empresa' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  select inv.* into i
    from public.invitaciones_equipo inv
    join auth.users u on u.id = yo and lower(u.email) = inv.correo
   where inv.id = p_id and inv.estado = 'enviada' and inv.vence_en > now()
     for update of inv;
  if i.id is null then
    raise exception 'La invitación venció o no es para este correo'
      using errcode = 'check_violation', hint = 'invitacion_no_valida';
  end if;
  if privado.mi_organizacion() is not null then
    raise exception 'Esta cuenta ya pertenece a una empresa'
      using errcode = 'check_violation', hint = 'ya_tiene_empresa';
  end if;
  insert into public.miembros (organizacion_id, perfil_id, rol) values (i.organizacion_id, yo, i.rol);
  if i.sucursal_id is not null then
    -- Solo las que siguen abiertas en esa organización.
    insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id)
    select i.organizacion_id, yo, s.id
      from public.sucursales s
     where s.organizacion_id = i.organizacion_id and s.estado = 'activa'
       and s.id = any(array_prepend(i.sucursal_id, i.sucursales_extra))
    on conflict do nothing;
  end if;
  update public.invitaciones_equipo set estado = 'aceptada' where id = i.id;
end;
$$;

---------------------------------------------------------------------------------------------------
-- Aceptar a quien pidió entrar
---------------------------------------------------------------------------------------------------
drop function public.resolver_acceso(uuid, boolean, text, uuid);

create function public.resolver_acceso(
  p_id uuid,
  p_aceptar boolean,
  p_rol text default null,
  p_sucursal_id uuid default null,
  p_sucursales_extra uuid[] default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
  extra uuid[] := coalesce(p_sucursales_extra, '{}');
  s public.solicitudes_acceso%rowtype;
begin
  select x.* into s from public.solicitudes_acceso x
   where x.id = p_id and x.organizacion_id = mia and x.estado = 'pendiente' for update;
  if s.id is null then
    raise exception 'No encontramos esa solicitud' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if p_aceptar then
    if p_rol is null or (p_rol = 'dueno') <> (p_sucursal_id is null)
       or (p_sucursal_id is null and cardinality(extra) > 0) then
      raise exception 'Elige el rol y la sucursal' using errcode = 'check_violation', hint = 'falta_sucursal';
    end if;
    if exists (
      select 1 from unnest(array_prepend(p_sucursal_id, extra)) x
       where x is not null and x not in (select privado.mis_sucursales_activas())
    ) then
      raise exception 'Esa sucursal no es tuya' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
    end if;
    if exists (select 1 from public.miembros m where m.perfil_id = s.perfil_id) then
      raise exception 'Esa cuenta ya pertenece a una empresa'
        using errcode = 'check_violation', hint = 'ya_tiene_empresa';
    end if;
    insert into public.miembros (organizacion_id, perfil_id, rol) values (mia, s.perfil_id, p_rol);
    if p_sucursal_id is not null then
      insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id)
      select distinct mia, s.perfil_id, x from unnest(array_prepend(p_sucursal_id, extra)) as x
      on conflict do nothing;
    end if;
  end if;
  update public.solicitudes_acceso
     set estado = case when p_aceptar then 'aceptada' else 'rechazada' end, resuelta_en = now()
   where id = s.id;
end;
$$;

revoke all on function
  public.invitar_equipo(text, text, uuid, uuid[]),
  public.resolver_acceso(uuid, boolean, text, uuid, uuid[])
  from public, anon, authenticated, service_role;
grant execute on function
  public.invitar_equipo(text, text, uuid, uuid[]),
  public.resolver_acceso(uuid, boolean, text, uuid, uuid[])
  to authenticated;
