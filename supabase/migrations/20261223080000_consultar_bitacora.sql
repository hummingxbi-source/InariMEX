-- Parte C: consultar la bitácora desde el panel (RF-83). Ver D-093.

create index auditoria_recurso on public.auditoria (recurso_id, id desc);

-- Una página de la bitácora, de lo más nuevo a lo más viejo, con el nombre de quien lo hizo y de lo
-- que tocó. Si algo ya se borró, su nombre va vacío: la bitácora solo guarda identificadores.
--   p_quien: 'admin', 'empresa', 'candidato' o 'app' (lo que hizo sola la app).
--   p_sobre: una cuenta o una empresa. Trae lo que hizo y lo que le hicieron; de una empresa,
--            también lo de sus sucursales, RFC, vacantes, cambios y postulaciones.
--   p_antes: el último id de la página anterior.
create function public.consultar_bitacora(
  p_acciones text[] default null,
  p_quien text default null,
  p_desde date default null,
  p_hasta date default null,
  p_sobre uuid default null,
  p_antes bigint default null
)
returns table (
  id bigint, fecha timestamptz, accion text, detalle jsonb, actor_rol public.rol_usuario,
  con_actor boolean, actor text, recurso_tipo text, recurso text, empresa_id uuid, cuenta_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  relacionados text[];
begin
  perform privado.exigir_admin();
  if p_sobre is not null then
    select array_agg(x.id::text) into relacionados from (
      select p_sobre as id
      union all select s.id from public.sucursales s where s.organizacion_id = p_sobre
      union all select r.id from public.organizacion_rfc r where r.organizacion_id = p_sobre
      union all select v.id from public.vacantes v where v.organizacion_id = p_sobre
      union all select c.id from public.cambios_por_revisar c where c.organizacion_id = p_sobre
      union all select p.id from public.postulaciones p where p.organizacion_id = p_sobre
    ) x;
  end if;

  return query
  with pagina as (
    select a.*, privado.uuid_o_nulo(a.recurso_id) as rid
      from public.auditoria a
     where (p_antes is null or a.id < p_antes)
       and (p_acciones is null or a.accion = any (p_acciones))
       and case
             when p_quien is null then true
             when p_quien = 'app' then a.actor_id is null
             else a.actor_rol::text = p_quien
           end
       and (p_desde is null or a.ocurrio_en >= p_desde::timestamp at time zone 'America/Mexico_City')
       and (p_hasta is null or a.ocurrio_en < (p_hasta + 1)::timestamp at time zone 'America/Mexico_City')
       and (p_sobre is null or a.actor_id = p_sobre or a.recurso_id = any (relacionados))
     order by a.id desc
     limit 51
  )
  select g.id, g.ocurrio_en, g.accion, g.detalle, g.actor_rol, g.actor_id is not null,
         coalesce(quien.nombre, correo.email::text), g.recurso_tipo,
         case
           when g.rid = g.actor_id then null -- lo hizo sobre su propia cuenta: ya dice quién
           when g.recurso_tipo = 'config' then g.recurso_id
           when cuenta.id is not null then coalesce(cuenta.nombre, correo_cuenta.email::text)
           else nullif(concat_ws(' · ', v.titulo, s.nombre_corto, r.rfc, o.nombre_comercial), '')
         end,
         o.id,
         case when cuenta.rol in ('candidato', 'empresa') then cuenta.id end
    from pagina g
    left join public.perfiles quien on quien.id = g.actor_id
    left join auth.users correo on correo.id = g.actor_id
    left join public.perfiles cuenta on g.recurso_tipo = 'perfil' and cuenta.id = g.rid
    left join auth.users correo_cuenta on correo_cuenta.id = cuenta.id
    left join public.postulaciones p on g.recurso_tipo = 'postulacion' and p.id = g.rid
    left join public.cambios_por_revisar c on g.recurso_tipo = 'cambio' and c.id = g.rid
    left join public.vacantes v
      on v.id = case g.recurso_tipo when 'vacante' then g.rid else coalesce(p.vacante_id, c.vacante_id) end
    left join public.sucursales s
      on s.id = case g.recurso_tipo when 'sucursal' then g.rid else c.sucursal_id end
    left join public.organizacion_rfc r on g.recurso_tipo = 'rfc' and r.id = g.rid
    left join public.organizaciones o
      on o.id = case when g.recurso_tipo in ('organizacion', 'empresa') then g.rid
                     else coalesce(p.organizacion_id, c.organizacion_id, v.organizacion_id, s.organizacion_id, r.organizacion_id) end
   order by g.id desc;
end;
$$;

revoke all on function public.consultar_bitacora(text[], text, date, date, uuid, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.consultar_bitacora(text[], text, date, date, uuid, bigint) to authenticated;
