-- Parte C · avisar a la empresa lo que el candidato responde a la entrevista (NT-42, RF-43, D-147). Usa el tipo de
-- correo `entrevista`. Las funciones y columnas de `entrevistas` (de B) no cambian.

-- A quien la agendó. Si ya no atiende esa sucursal, a quienes la atienden; si no hay, a los dueños.
create function privado.equipo_de_entrevista(p_id uuid)
returns table (perfil_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with equipo as (
    select m.perfil_id, e.creada_por, m.rol = 'dueno' as es_dueno,
           exists (select 1 from public.miembro_sucursales ms
                    where ms.perfil_id = m.perfil_id and ms.sucursal_id = v.sucursal_id) as asignado
      from public.entrevistas e
      join public.postulaciones p on p.id = e.postulacion_id
      join public.vacantes v on v.id = p.vacante_id
      join public.miembros m on m.organizacion_id = e.organizacion_id
     where e.id = p_id
  ), opciones as (
    select q.perfil_id, case when q.perfil_id = q.creada_por and (q.asignado or q.es_dueno) then 1
                             when q.asignado then 2 when q.es_dueno then 3 end as orden
      from equipo q
  )
  select o.perfil_id from opciones o where o.orden = (select min(x.orden) from opciones x)
$$;

create function privado.avisar_respuesta_de_entrevista()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  momento text;
  ref text := 'respuesta_entrevista:' || new.id;
begin
  if new.estado = old.estado and new.inicia_en = old.inicia_en then return null; end if;
  -- Lo que no ha salido ya no vale: respondió otra cosa o la empresa la movió.
  perform privado.cancelar_correos(ref);
  if new.estado = old.estado
     or not exists (select 1 from public.postulaciones p
                     where p.id = new.postulacion_id and p.candidato_id = auth.uid()) then
    return null;
  end if;
  momento := case new.estado when 'confirmada' then 'confirmo' when 'cambio_pedido' then 'pidio_cambio'
                             when 'cancelada' then 'cancelo' end;
  -- Cancelar una que ya pasó no le dice nada a la empresa. Pedir otra hora, sí.
  if momento is null or (momento <> 'pidio_cambio' and new.inicia_en <= now()) then return null; end if;
  perform privado.encolar_correo('entrevista', q.perfil_id, null,
            privado.datos_de_entrevista(new.id, 'empresa', momento), ref)
     from privado.equipo_de_entrevista(new.id) q;
  return null;
end;
$$;
create trigger avisar_respuesta_de_entrevista after update of inicia_en, estado on public.entrevistas
  for each row execute function privado.avisar_respuesta_de_entrevista();

revoke all on function privado.equipo_de_entrevista(uuid), privado.avisar_respuesta_de_entrevista()
  from public, anon, authenticated, service_role;

-- Igual que antes; a quién de la empresa le toca ahora sale de `equipo_de_entrevista`.
CREATE OR REPLACE FUNCTION public.recordar_entrevistas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e record;
  cuantas integer := 0;
begin
  for e in
    select x.id, x.inicia_en, x.creada_por, x.organizacion_id, p.candidato_id, v.sucursal_id
      from public.entrevistas x
      join public.postulaciones p on p.id = x.postulacion_id
      join public.vacantes v on v.id = p.vacante_id
      join public.sucursales s on s.id = v.sucursal_id
      join public.organizaciones o on o.id = x.organizacion_id
      left join public.sucursales l on l.id = x.sucursal_id
     where x.estado in ('propuesta', 'confirmada')
       and x.inicia_en > now() and x.inicia_en <= now() + interval '24 hours'
       -- En pausa por seguridad no se invita a nadie a acudir. Si se reactiva a tiempo, sale entonces.
       and 'normal' = all (array[v.estado_seguridad, s.estado_seguridad, o.estado_seguridad,
                                 coalesce(l.estado_seguridad, 'normal')])
       and not exists (select 1 from public.entrevista_recordatorios r
                        where r.entrevista_id = x.id and r.inicia_en = x.inicia_en)
     order by x.inicia_en
     limit 200
     for update of x skip locked
  loop
    insert into public.entrevista_recordatorios values (e.id, e.inicia_en)
    on conflict (entrevista_id) do update set inicia_en = excluded.inicia_en;

    perform privado.encolar_correo('entrevista', e.candidato_id, null,
      privado.datos_de_entrevista(e.id, 'candidato', 'recordatorio'), 'entrevista:' || e.id);

    perform privado.encolar_correo('entrevista', q.perfil_id, null,
      privado.datos_de_entrevista(e.id, 'empresa', 'recordatorio'), 'entrevista:' || e.id)
    from privado.equipo_de_entrevista(e.id) q;
    cuantas := cuantas + 1;
  end loop;
  return cuantas;
end;
$function$;
