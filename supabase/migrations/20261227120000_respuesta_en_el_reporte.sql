-- Parte C · el administrador lee lo que la empresa contestó a un reporte (D-145, cierra lo que D-116 dejó
-- pendiente de C). La empresa contesta cuando el reporte ya se cerró, así que la respuesta lo regresa
-- a "Por revisar" hasta que alguien la lea. No toca `reporte_respuestas`, que es de B.

alter table public.reportes add column respuesta_vista_en timestamptz;
comment on column public.reportes.respuesta_vista_en is
  'Parte C. Fecha de la última respuesta de la empresa que ya leyó un administrador. Una más nueva está pendiente.';

create function privado.respuestas_por_revisar()
returns table (reporte_id uuid, organizacion_id uuid, motivo text, desde timestamptz, ultima uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.organizacion_id, r.motivo, min(a.creado_en), (array_agg(a.id order by a.creado_en desc, a.id desc))[1]
    from public.reporte_respuestas a join public.reportes r on r.id = a.reporte_id
   where r.respuesta_vista_en is null or a.creado_en > r.respuesta_vista_en
   group by r.id
$$;
revoke all on function privado.respuestas_por_revisar() from public, anon, authenticated, service_role;

create function public.respuestas_por_revisar()
returns table (id uuid, empresa_id uuid, empresa text, motivo text, desde timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select a.reporte_id, o.id, o.nombre_comercial, m.texto, a.desde
      from privado.respuestas_por_revisar() a
      join public.organizaciones o on o.id = a.organizacion_id
      join public.reporte_motivos m on m.clave = a.motivo
     order by a.desde
     limit 100;
end;
$$;

-- Recibe la última que se leyó en pantalla: si mientras tanto llegó otra, esa sigue pendiente.
create function public.revisar_respuesta(p_reporte_id uuid, p_respuesta_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update public.reportes r set respuesta_vista_en = a.creado_en
    from public.reporte_respuestas a
   where r.id = p_reporte_id and a.id = p_respuesta_id and a.reporte_id = r.id
     and (r.respuesta_vista_en is null or a.creado_en > r.respuesta_vista_en);
  if not found then
    raise exception 'Ya se revisó' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  perform privado.registrar_auditoria('reporte.revisar_respuesta', 'reporte', p_reporte_id::text, '{}'::jsonb);
end;
$$;

revoke all on function public.respuestas_por_revisar(), public.revisar_respuesta(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.respuestas_por_revisar(), public.revisar_respuesta(uuid, uuid) to authenticated;

-- Igual que antes, más `respuestas`.
CREATE OR REPLACE FUNCTION public.ver_reporte(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r jsonb;
begin
  perform privado.exigir_admin();
  select jsonb_build_object(
    'id', x.id, 'tipo', x.tipo, 'nivel', x.nivel, 'motivo', m.texto, 'relato', x.relato,
    'ocurrio_en', x.ocurrio_en, 'creado_en', x.creado_en, 'estado', x.estado, 'nota', x.nota,
    'resuelto_en', x.resuelto_en,
    'empresa', jsonb_build_object('id', o.id, 'nombre', o.nombre_comercial, 'seguridad', o.estado_seguridad),
    'sucursal', case when s.id is not null then
      jsonb_build_object('id', s.id, 'nombre', coalesce(s.nombre_propio, s.nombre_corto), 'seguridad', s.estado_seguridad) end,
    'vacante', case when v.id is not null then
      jsonb_build_object('id', v.id, 'nombre', v.titulo, 'seguridad', v.estado_seguridad) end,
    'candidato', case when c.id is not null then jsonb_build_object('id', c.id, 'nombre', c.nombre) end,
    'reporta', case when q.id is not null then jsonb_build_object('id', q.id, 'nombre', q.nombre) end,
    -- De otras personas sobre lo mismo, en 90 días (EMPRESA-CIERRE 3).
    'otros', (select count(distinct y.reporta_id) from public.reportes y
               where y.id <> x.id and y.tipo = x.tipo and y.estado <> 'no_procede'
                 and y.reporta_id is distinct from x.reporta_id and y.creado_en > now() - interval '90 days'
                 and case x.tipo when 'vacante' then y.sucursal_id = x.sucursal_id else y.candidato_id = x.candidato_id end),
    -- Lo que contestó la empresa, de la primera a la última. `nueva`: nadie la ha revisado.
    'respuestas', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', a.id, 'texto', a.texto, 'creado_en', a.creado_en, 'nombre', p.nombre,
                 'nueva', x.respuesta_vista_en is null or a.creado_en > x.respuesta_vista_en) order by a.creado_en, a.id), '[]')
               from public.reporte_respuestas a left join public.perfiles p on p.id = a.creado_por
              where a.reporte_id = x.id),
    'descartados_de_quien_reporta', (select count(*) from public.reportes y
               where y.reporta_id = x.reporta_id and y.estado = 'no_procede' and y.id <> x.id))
    into r
    from public.reportes x
    join public.reporte_motivos m on m.clave = x.motivo
    join public.organizaciones o on o.id = x.organizacion_id
    left join public.sucursales s on s.id = x.sucursal_id
    left join public.vacantes v on v.id = x.vacante_id
    left join public.perfiles c on c.id = x.candidato_id
    left join public.perfiles q on q.id = x.reporta_id
   where x.id = p_id;
  return r;
end;
$function$;

-- Igual que antes, más las respuestas de empresas.
CREATE OR REPLACE FUNCTION privado.pendientes_admin()
 RETURNS TABLE(clave text, tipo text, empresa text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  union all
  select 'reporte:' || r.id, case r.nivel when 'peligro' then 'reporte_peligro' else 'reporte' end, o.nombre_comercial
    from public.reportes r join public.organizaciones o on o.id = r.organizacion_id
   where r.estado = 'abierto'
  union all
  select 'respuesta:' || a.ultima, 'respuesta_reporte', o.nombre_comercial
    from privado.respuestas_por_revisar() a join public.organizaciones o on o.id = a.organizacion_id
$function$;
