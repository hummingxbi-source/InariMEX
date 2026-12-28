-- Parte C: fotos o capturas al reportar (RF-82, RF-100). Ver D-153.
-- Van en un bucket privado, en `<reporte_id>/<uuid>`. Las sube quien hizo el reporte, en su primera hora;
-- las lee solo un administrador con su segundo factor. Nadie más: ni quien las mandó.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function privado.evidencia_subible(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_ruta ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'
     and exists (select 1 from public.reportes r
                  where r.id::text = split_part(p_ruta, '/', 1) and r.reporta_id = auth.uid()
                    and r.estado = 'abierto' and r.creado_en > now() - interval '1 hour')
     and (select count(*) from storage.objects o
           where o.bucket_id = 'evidencias' and o.name like split_part(p_ruta, '/', 1) || '/%') < 3
$$;
revoke all on function privado.evidencia_subible(text) from public, anon, authenticated, service_role;
grant execute on function privado.evidencia_subible(text) to authenticated;

create policy "evidencias: quien reporta sube las suyas"
on storage.objects for insert to authenticated
with check (bucket_id = 'evidencias' and privado.evidencia_subible(name));
create policy "evidencias: admin las lee"
on storage.objects for select to authenticated
using (bucket_id = 'evidencias' and (select privado.es_admin()));

-- Queda en la bitácora quién abrió cada una, como con la INE (D-080). Si falla, no se enseña.
create function public.evidencia_abierta(p_reporte_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if not exists (select 1 from public.reportes r where r.id = p_reporte_id) then
    raise exception 'Ese reporte no existe' using errcode = 'check_violation';
  end if;
  perform privado.registrar_auditoria('evidencia.abrir', 'reporte', p_reporte_id::text);
end;
$$;
revoke all on function public.evidencia_abierta(uuid) from public, anon, authenticated, service_role;
grant execute on function public.evidencia_abierta(uuid) to authenticated;

-- Igual que en 20261223110000, y ahora dice cuál reporte creó, para subirle sus fotos.
drop function public.reportar(text, uuid, text, text, date);
create function public.reportar(p_tipo text, p_id uuid, p_motivo text, p_relato text, p_ocurrio date default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  m public.reporte_motivos%rowtype;
  nuevo uuid;
begin
  select * into r from privado.reportable(p_tipo, p_id);
  if not found then
    raise exception 'No existe o no te toca' using errcode = 'check_violation', hint = 'no_reportable';
  end if;
  select x.* into m from public.reporte_motivos x
   where x.clave = p_motivo and x.tipo = p_tipo and x.activo and (r.se_postulo or not x.pide_postulacion);
  if m.clave is null then
    raise exception 'Motivo inválido' using errcode = 'check_violation', hint = 'motivo_invalido';
  end if;
  if p_ocurrio > (now() at time zone 'America/Mexico_City')::date then
    raise exception 'La fecha es futura' using errcode = 'check_violation', hint = 'fecha_futura';
  end if;
  -- Dos envíos a la vez de la misma persona no se brincan el tope.
  perform pg_advisory_xact_lock(hashtextextended('reportar:' || auth.uid(), 0));
  if (select count(*) from public.reportes x where x.reporta_id = auth.uid() and x.creado_en > now() - interval '1 day')
     >= privado.ajuste_numero('reportes.por_dia', 10) then
    raise exception 'Demasiados reportes hoy' using errcode = 'check_violation', hint = 'demasiados_reportes';
  end if;
  insert into public.reportes (tipo, motivo, nivel, reporta_id, organizacion_id, sucursal_id, vacante_id, candidato_id, relato, ocurrio_en)
  values (p_tipo, m.clave, m.nivel, auth.uid(), r.organizacion_id, r.sucursal_id, r.vacante_id, r.candidato_id, btrim(p_relato), p_ocurrio)
  on conflict do nothing
  returning id into nuevo;
  if nuevo is null then
    raise exception 'Ya lo reportaste' using errcode = 'check_violation', hint = 'ya_reportado';
  end if;
  -- Sin el relato: trae datos personales (RNF-38).
  perform privado.registrar_auditoria('reporte.crear', 'reporte', nuevo::text, jsonb_build_object('motivo', m.texto));
  return nuevo;
end;
$$;
revoke all on function public.reportar(text, uuid, text, text, date) from public, anon, authenticated, service_role;
grant execute on function public.reportar(text, uuid, text, text, date) to authenticated;

-- Igual que en 20261223020000, más la evidencia: 90 días después de cerrar el reporte.
-- `limpieza.dias_evidencia` en `config` cambia el plazo; 0 lo apaga.
create or replace function public.archivos_por_limpiar(p_limite integer default 100)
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
     where f.bucket_id in ('fotos-candidatos', 'identificaciones', 'constancias-fiscales', 'logos-empresas', 'evidencias')
  )
  select a.bucket_id, a.name
    from archivos a
    left join public.organizaciones o on a.bucket_id not in ('fotos-candidatos', 'evidencias') and o.id::text = a.carpeta
   where case
     -- De alguien o de una empresa que ya no existe. Un día de margen, por si se está creando.
     when a.bucket_id = 'fotos-candidatos' then
       a.desde < now() - interval '1 day'
       and not exists (select 1 from public.candidatos c where c.perfil_id::text = a.carpeta)
     -- Evidencia: mientras el reporte está abierto, se queda. Ya cerrado, hasta que pase el plazo, o antes
     -- si quien la mandó borró su cuenta (como lo que escribió).
     when a.bucket_id = 'evidencias' then
       a.desde < now() - interval '1 day' and not exists (
         select 1 from public.reportes r
          where r.id::text = a.carpeta
            and (r.estado = 'abierto'
                 or (r.reporta_id is not null
                     and (privado.ajuste_numero('limpieza.dias_evidencia', 90) <= 0
                          or r.resuelto_en > now() - privado.ajuste_numero('limpieza.dias_evidencia', 90) * interval '1 day'))))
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
