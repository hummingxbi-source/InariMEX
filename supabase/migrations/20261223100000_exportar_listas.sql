-- Parte C: exportar candidatos, empresas y vacantes a CSV desde el panel (RF-85). Ver D-095.

-- Devuelve la lista completa en un solo valor y anota quién la exportó y cuántos renglones llevaba.
-- Solo lo necesario para contactar y dar seguimiento: ni celular, ni CV, ni foto, ni documentos,
-- ni domicilios, ni sueldo que pide un candidato.
create function public.exportar_lista(p_lista text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  zona constant text := 'America/Mexico_City';
  r json;
begin
  perform privado.exigir_admin();
  if p_lista = 'candidatos' then
    select json_agg(t) into r from (
      select p.nombre, u.email as correo, u.email_confirmed_at is not null as correo_confirmado,
             p.estado, replace(c.sector, '_', ' ') as sector, c.puesto_deseado as puesto, c.municipio,
             (select count(*) from public.postulaciones x where x.candidato_id = p.id) as postulaciones,
             (p.creado_en at time zone zona)::date as registro
        from public.perfiles p
        join auth.users u on u.id = p.id
        left join public.candidatos c on c.perfil_id = p.id
       where p.rol = 'candidato'
       order by p.creado_en, p.id
    ) t;
  elsif p_lista = 'empresas' then
    select json_agg(t) into r from (
      select o.nombre_comercial as nombre, replace(o.tipo, '_', ' ') as tipo, o.sector, o.municipio,
             replace(o.estado_verificacion, '_', ' ') as verificacion,
             replace(o.estado_seguridad, '_', ' ') as seguridad,
             (select replace(pl.estado, '_', ' ') from privado.plan_de(o.id) pl) as plan,
             d.dueno, d.correo,
             (select count(*) from public.sucursales s where s.organizacion_id = o.id) as sucursales,
             (select count(*) from public.vacantes v where v.organizacion_id = o.id) as vacantes,
             (o.creado_en at time zone zona)::date as registro
        from public.organizaciones o
        left join lateral (
          select string_agg(p.nombre, ', ' order by m.creado_en, p.id) as dueno,
                 string_agg(u.email, ', ' order by m.creado_en, p.id) as correo
            from public.miembros m
            join public.perfiles p on p.id = m.perfil_id
            join auth.users u on u.id = p.id
           where m.organizacion_id = o.id and m.rol = 'dueno'
        ) d on true
       order by o.creado_en, o.id
    ) t;
  elsif p_lista = 'vacantes' then
    select json_agg(t) into r from (
      select v.titulo, o.nombre_comercial as empresa, s.nombre_corto as sucursal, v.sector, v.municipio,
             replace(v.estado, '_', ' ') as estado, replace(v.estado_seguridad, '_', ' ') as seguridad,
             v.plazas, v.sueldo_min, v.sueldo_max,
             (select count(*) from public.postulaciones x where x.vacante_id = v.id) as postulaciones,
             (v.creado_en at time zone zona)::date as creada,
             (v.publicada_en at time zone zona)::date as publicada,
             (v.vence_en at time zone zona)::date as vence
        from public.vacantes v
        join public.organizaciones o on o.id = v.organizacion_id
        left join public.sucursales s on s.id = v.sucursal_id
       order by v.creado_en, v.id
    ) t;
  else
    raise exception 'Lista desconocida' using errcode = 'check_violation', hint = 'lista_desconocida';
  end if;
  r := coalesce(r, '[]'::json);
  perform privado.registrar_auditoria('datos.exportar', 'lista', p_lista,
    jsonb_build_object('lista', p_lista, 'registros', json_array_length(r)));
  return r;
end;
$$;

revoke all on function public.exportar_lista(text) from public, anon, authenticated, service_role;
grant execute on function public.exportar_lista(text) to authenticated;
