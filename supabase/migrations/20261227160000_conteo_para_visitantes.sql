-- Parte C: el número de "Vacantes cerca de ti" cuenta todas (D-034, D-149).
-- La pantalla promete el número real, pero se contaba sobre las 100 vacantes más nuevas: con más
-- publicadas, el total salía corto y un sector con vacantes podía verse vacío.
--   * `conteo_para_visitantes`: cuántas hay por sector y municipio, sin tope.
--   * `vacantes_para_visitantes`: ahora recibe el sector y los municipios que van primero.
-- Las dos usan la misma regla de qué se ve, para que nunca digan cosas distintas.

create function privado.vacantes_sin_cuenta()
returns setof public.vacantes
language sql
stable
security definer
set search_path = ''
as $$
  select v.*
    from public.vacantes v
   where v.estado = 'publicada'
     and v.estado_seguridad = 'normal'
     and v.oculta_desde is null
     and v.vence_en > now()
     and v.sucursal_id not in (select privado.sucursales_ocultas())
$$;
revoke all on function privado.vacantes_sin_cuenta() from public, anon, authenticated, service_role;

create function public.conteo_para_visitantes()
returns table (sector text, municipio text, total int)
language sql
stable
security definer
set search_path = ''
as $$
  select v.sector::text, btrim(v.municipio), count(*)::int
    from privado.vacantes_sin_cuenta() v
   group by 1, 2
   order by 3 desc, 1, 2
$$;
revoke all on function public.conteo_para_visitantes() from public, anon, authenticated, service_role;
grant execute on function public.conteo_para_visitantes() to service_role;

-- Los parámetros nuevos traen valor por defecto: el Worker anterior sigue funcionando mientras se
-- publica el nuevo.
drop function public.vacantes_para_visitantes(int);
create function public.vacantes_para_visitantes(
  p_limite int default 100, p_sector text default null, p_municipios text[] default '{}'
)
returns table (
  titulo text, sector text, municipio text, sueldo_min int, sueldo_max int, turno text, empresa_nombre text
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.titulo, v.sector::text, v.municipio, v.sueldo_min, v.sueldo_max, v.turno::text, o.nombre_comercial
    from privado.vacantes_sin_cuenta() v
    join public.organizaciones o on o.id = v.organizacion_id
   where p_sector is null or v.sector::text = p_sector
   order by coalesce(btrim(v.municipio) = any (p_municipios), false) desc, v.publicada_en desc, v.id
   limit least(greatest(coalesce(p_limite, 100), 0), 100)
$$;
revoke all on function public.vacantes_para_visitantes(int, text, text[])
  from public, anon, authenticated, service_role;
grant execute on function public.vacantes_para_visitantes(int, text, text[]) to service_role;
