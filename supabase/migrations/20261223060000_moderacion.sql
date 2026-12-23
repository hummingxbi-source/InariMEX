-- Parte C: aprobar desde el panel las vacantes en revisión y los cambios a algo ya aprobado
-- (RF-82, RF-98). Ver D-091. resolver_cambio ya existía; faltaba lo de vacantes y avisarle a la empresa.

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta'
));

-- A los dueños y a los encargados de esa sucursal, con el motivo si no se aprobó.
create function privado.avisar_revision(
  p_que text, p_id uuid, p_organizacion_id uuid, p_sucursal_id uuid, p_nombre text, p_aprobada boolean, p_nota text
)
returns void
language sql
security definer
set search_path = ''
as $$
  select privado.encolar_correo('revision_resuelta', m.perfil_id, null, jsonb_build_object(
           'que', p_que, 'id', p_id, 'nombre', p_nombre, 'aprobada', p_aprobada,
           'motivo', case when not p_aprobada then nullif(btrim(p_nota), '') end))
    from public.miembros m
   where m.organizacion_id = p_organizacion_id
     and (m.rol = 'dueno' or (m.rol = 'encargado' and exists (
       select 1 from public.miembro_sucursales ms
        where ms.perfil_id = m.perfil_id and ms.sucursal_id = p_sucursal_id)))
$$;

-- Aprobar la publica; si no, regresa a borrador para que la corrijan. p_version es el `actualizado_en`
-- que vio quien decide: si la empresa la editó después, hay que verla otra vez.
create function public.resolver_vacante(p_id uuid, p_version timestamptz, p_aprobar boolean, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.vacantes%rowtype;
begin
  perform privado.exigir_admin();
  select x.* into v from public.vacantes x where x.id = p_id and x.estado = 'en_revision' for update;
  if v.id is null or v.actualizado_en is distinct from p_version then
    raise exception 'La vacante cambió o ya se resolvió' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  if not p_aprobar and nullif(btrim(p_nota), '') is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  -- Las reglas de publicar no se le piden al administrador: se revisan aquí, porque pudieron cambiar
  -- mientras esperaba.
  if p_aprobar and not exists (
    select 1 from public.organizaciones o
      join public.sucursales s on s.id = v.sucursal_id
     where o.id = v.organizacion_id and o.estado_verificacion = 'verificada' and o.estado_seguridad = 'normal'
       and s.estado = 'activa' and s.estado_verificacion = 'verificada' and s.estado_seguridad = 'normal'
       and v.estado_seguridad = 'normal'
       and (select p.estado from privado.plan_de(o.id) p) in ('prueba', 'activo')
  ) then
    raise exception 'La empresa no puede publicar por ahora' using errcode = 'check_violation', hint = 'empresa_no_publica';
  end if;

  update public.vacantes set estado = case when p_aprobar then 'publicada' else 'borrador' end where id = v.id;
  perform privado.registrar_auditoria('vacante.resolver', 'vacante', v.id::text, jsonb_build_object('aprobado', p_aprobar));
  perform privado.avisar_revision('vacante', v.id, v.organizacion_id, v.sucursal_id, v.titulo, p_aprobar, p_nota);
end;
$$;

create function privado.avisar_cambio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.vacante_id is not null then
    perform privado.avisar_revision('cambio_vacante', v.id, v.organizacion_id, v.sucursal_id, v.titulo,
              new.estado = 'aprobado', new.nota)
       from public.vacantes v where v.id = new.vacante_id;
  else
    perform privado.avisar_revision('cambio_sucursal', s.id, s.organizacion_id, s.id,
              coalesce(s.nombre_propio, s.nombre_corto), new.estado = 'aprobado', new.nota)
       from public.sucursales s where s.id = new.sucursal_id;
  end if;
  return null;
end;
$$;

create trigger avisar_cambio
  after update of estado on public.cambios_por_revisar
  for each row when (old.estado = 'pendiente' and new.estado in ('aprobado', 'rechazado'))
  execute function privado.avisar_cambio();

---------------------------------------------------------------------------------------------------
-- El correo a los administradores (D-089) también cuenta estas dos. Las condiciones son las de
-- plataforma/repositorios/moderacion.ts: si cambian allá, cambian aquí.
---------------------------------------------------------------------------------------------------
create or replace function privado.pendientes_admin()
returns table (clave text, tipo text, empresa text)
language sql
stable
security definer
set search_path = ''
as $$
  with pendientes as (
    select 'empresa' as tipo, o.id, o.id as organizacion_id, o.nombre_comercial as empresa
      from public.organizaciones o
     where o.estado_verificacion = 'en_revision'
    union all
    select 'sucursal', s.id, o.id, o.nombre_comercial
      from public.sucursales s join public.organizaciones o on o.id = s.organizacion_id
     where s.estado_verificacion = 'pendiente' and s.estado = 'activa'
       and s.domicilio is not null and s.cp is not null and o.estado_verificacion = 'verificada'
    union all
    select 'rfc', r.id, o.id, o.nombre_comercial
      from public.organizacion_rfc r join public.organizaciones o on o.id = r.organizacion_id
     where r.estado = 'pendiente' and r.constancia_path is not null and o.estado_verificacion = 'verificada'
  )
  select p.tipo || ':' || p.id || ':' || coalesce((
           select max(v.id) from public.verificaciones v
            where v.organizacion_id = p.organizacion_id and v.tipo = 'resolucion'
              and v.sucursal_id is not distinct from case when p.tipo = 'sucursal' then p.id end
              and v.rfc_id is not distinct from case when p.tipo = 'rfc' then p.id end
         ), 0), p.tipo, p.empresa
    from pendientes p
  union all
  select 'vacante:' || v.id || ':' || extract(epoch from v.enviada_a_revision_en), 'vacante', o.nombre_comercial
    from public.vacantes v join public.organizaciones o on o.id = v.organizacion_id
   where v.estado = 'en_revision'
  union all
  select 'cambio:' || c.id, 'cambio', o.nombre_comercial
    from public.cambios_por_revisar c
    join public.organizaciones o on o.id = c.organizacion_id
    left join public.vacantes v on v.id = c.vacante_id
    left join public.sucursales s on s.id = c.sucursal_id
   where c.estado = 'pendiente' and (v.estado in ('publicada', 'pausada') or s.estado = 'activa')
  union all
  select 'lista_69b:' || c.rfc_id || ':' || c.situacion, 'lista_69b', c.empresa
    from privado.coincidencias_69b() c
$$;

revoke all on function
  privado.avisar_revision(text, uuid, uuid, uuid, text, boolean, text), privado.avisar_cambio(),
  public.resolver_vacante(uuid, timestamptz, boolean, text)
  from public, anon, authenticated, service_role;
grant execute on function public.resolver_vacante(uuid, timestamptz, boolean, text) to authenticated;
