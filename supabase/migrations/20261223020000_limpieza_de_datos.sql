-- Parte C: limpieza diaria de datos que ya no se deben guardar (D-058, D-067, D-084). Ver D-086.
--   1. El Worker pide archivos_por_limpiar() y los borra con la API de Storage: la base no puede.
--   2. terminar_limpieza() borra las empresas cerradas que ya no tienen archivos.
-- Plazos en `config`; 0 apaga esa parte: limpieza.dias_empresa_cerrada (90) y limpieza.dias_ine_sin_enviar (30).

-- Lo que queda de una empresa borrada: cerrar la cuenta no borra su historial (EMPRESA-CIERRE 3.4).
create table public.empresas_cerradas (
  id uuid primary key,
  rfcs text[] not null,
  -- Pausas y suspensiones: [{objeto, estado, motivo, fecha}].
  historial jsonb not null check (jsonb_typeof(historial) = 'array'),
  cerrada_en timestamptz not null,
  borrada_en timestamptz not null default now()
);
comment on table public.empresas_cerradas is
  'Parte C. RFC verificados e historial de seguridad de empresas borradas, para reconocerlas si regresan. Solo administradores.';
alter table public.empresas_cerradas enable row level security;
revoke all on public.empresas_cerradas from public, anon, authenticated, service_role;
grant select on public.empresas_cerradas to authenticated;
create policy "empresas_cerradas: admin lee" on public.empresas_cerradas
  for select to authenticated using ((select privado.es_admin()));

-- Empresas que ya cumplieron su plazo y no tienen nada que obligue a conservarlas.
create function privado.empresas_por_borrar()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select o.id
    from public.organizaciones o
    cross join (select privado.ajuste_numero('limpieza.dias_empresa_cerrada', 90) as dias) c
   where c.dias > 0 and o.estado_seguridad = 'cierre_solicitado'
     and o.cierre_solicitado_en < now() - c.dias * interval '1 day'
     -- Algo pausado o suspendido por seguridad es un caso abierto. Cuando exista `reportes`, va aquí.
     and not exists (select 1 from public.sucursales s where s.organizacion_id = o.id and s.estado_seguridad <> 'normal')
     and not exists (select 1 from public.vacantes v where v.organizacion_id = o.id and v.estado_seguridad <> 'normal')
     -- Las facturas tienen su propio plazo legal.
     and not exists (select 1 from public.solicitudes_factura f where f.organizacion_id = o.id)
     -- Sin la postulación se pierde la llave del video, y quedaría guardado para siempre.
     and not exists (select 1 from public.postulaciones p where p.organizacion_id = o.id and p.video_uid is not null)
$$;

create function public.archivos_por_limpiar(p_limite integer default 100)
returns table (bucket text, ruta text)
language sql
stable
security definer
set search_path = ''
as $$
  with archivos as (
    select f.bucket_id, f.name, f.owner_id, greatest(f.created_at, f.updated_at) as desde,
           split_part(f.name, '/', 1) as carpeta, split_part(f.name, '/', 2) as nombre
      from storage.objects f
     where f.bucket_id in ('fotos-candidatos', 'identificaciones', 'constancias-fiscales', 'logos-empresas')
  )
  select a.bucket_id, a.name
    from archivos a
    left join public.organizaciones o on a.bucket_id <> 'fotos-candidatos' and o.id::text = a.carpeta
   where case
     -- De alguien o de una empresa que ya no existe. Un día de margen, por si se está creando.
     when a.bucket_id = 'fotos-candidatos' then
       a.desde < now() - interval '1 day'
       and not exists (select 1 from public.candidatos c where c.perfil_id::text = a.carpeta)
     when o.id is null then a.desde < now() - interval '1 day'
     when o.id in (select privado.empresas_por_borrar()) then true
     -- La INE de quien ya no está en la empresa, o la que nunca se mandó a revisar. La que ya se revisó
     -- la borra el panel.
     when a.bucket_id = 'identificaciones' then
       (a.owner_id is not null and not exists (
          select 1 from public.miembros m where m.organizacion_id = o.id and m.perfil_id::text = a.owner_id))
       or (o.estado_verificacion in ('sin_datos', 'correccion_pedida', 'rechazada')
           and privado.ajuste_numero('limpieza.dias_ine_sin_enviar', 30) > 0
           and a.desde < now() - privado.ajuste_numero('limpieza.dias_ine_sin_enviar', 30) * interval '1 day')
     -- Constancia de un RFC que nunca se guardó (se puede subir antes de escribirlo, D-069).
     when a.bucket_id = 'constancias-fiscales' then
       a.desde < now() - interval '30 days'
       and not exists (select 1 from public.organizacion_rfc r where r.id::text = a.nombre)
     else false
   end
   order by a.bucket_id, a.name
   limit least(greatest(p_limite, 1), 1000)
$$;

-- Borra las empresas que cumplieron su plazo, con las cuentas de sus dueños. El resto del equipo
-- conserva la suya. Una con archivos espera a la siguiente vuelta; una que falla no detiene a las demás.
create function public.terminar_limpieza(p_archivos integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  empresa uuid;
  duenos uuid[];
  borradas integer := 0;
  fallidas integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('limpieza_de_datos', 0));
  for empresa in select x.id from privado.empresas_por_borrar() as x (id) loop
    begin
      -- Si un administrador la reactivó hace un instante, ya no está en la lista.
      perform 1 from public.organizaciones o where o.id = empresa for update;
      continue when not exists (select 1 from privado.empresas_por_borrar() as x (id) where x.id = empresa)
        or exists (select 1 from storage.objects f
                    where f.bucket_id in ('identificaciones', 'constancias-fiscales', 'logos-empresas')
                      and f.name like empresa::text || '/%');

      insert into public.empresas_cerradas (id, rfcs, historial, cerrada_en)
      select o.id,
             -- Solo los comprobados: cualquiera pudo escribir el RFC de otra empresa.
             coalesce((select array_agg(distinct r.rfc) from public.organizacion_rfc r
                        where r.organizacion_id = o.id and r.estado = 'verificado'), '{}'),
             coalesce((select jsonb_agg(jsonb_build_object(
                         'objeto', case when e.vacante_id is not null then 'vacante'
                                        when e.sucursal_id is not null then 'sucursal' else 'empresa' end,
                         'estado', e.a_estado, 'motivo', e.motivo, 'fecha', e.creado_en) order by e.id)
                         from public.seguridad_eventos e
                        where e.organizacion_id = o.id and e.a_estado in ('pausada', 'suspendida')), '[]'),
             o.cierre_solicitado_en
        from public.organizaciones o where o.id = empresa;

      select coalesce(array_agg(m.perfil_id), '{}') into duenos
        from public.miembros m where m.organizacion_id = empresa and m.rol = 'dueno';
      perform privado.registrar_auditoria('empresa.borrar', 'empresa', empresa::text,
        jsonb_build_object('cuentas', cardinality(duenos)));
      delete from public.organizaciones where id = empresa;
      delete from auth.users where id = any (duenos);
      borradas := borradas + 1;
    exception when others then
      raise warning 'limpieza: no se pudo borrar una empresa (%)', sqlstate;
      fallidas := fallidas + 1;
    end;
  end loop;

  if p_archivos > 0 then
    perform privado.registrar_auditoria('limpieza.archivos', null, null, jsonb_build_object('borrados', p_archivos));
  end if;
  return jsonb_build_object('archivos', p_archivos, 'empresas', borradas, 'fallidas', fallidas);
end;
$$;

revoke all on function privado.empresas_por_borrar(), public.archivos_por_limpiar(integer),
  public.terminar_limpieza(integer) from public, anon, authenticated, service_role;
grant execute on function public.archivos_por_limpiar(integer), public.terminar_limpieza(integer) to service_role;
