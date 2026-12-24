-- Parte C: lo que ve quien todavía no tiene cuenta en "Vacantes cerca de ti" (D-034, D-111).
-- Antes el Worker leía la tabla con la llave de servicio, que se salta RLS, y repetía a mano parte de
-- las reglas: seguía mostrando vacantes de empresas con el plan vencido o de sucursales cerradas.
-- Mismas condiciones que la política "candidatos leen las publicadas y vigentes", y solo lo que ya es
-- público en el cartel: sin ids, dirección ni descripción.
create function public.vacantes_para_visitantes(p_limite int default 100)
returns table (
  titulo text, sector text, municipio text, sueldo_min int, sueldo_max int, turno text, empresa_nombre text
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.titulo, v.sector::text, v.municipio, v.sueldo_min, v.sueldo_max, v.turno::text, o.nombre_comercial
    from public.vacantes v
    join public.organizaciones o on o.id = v.organizacion_id
   where v.estado = 'publicada'
     and v.estado_seguridad = 'normal'
     and v.oculta_desde is null
     and v.vence_en > now()
     and v.sucursal_id not in (select privado.sucursales_ocultas())
   order by v.publicada_en desc, v.id
   limit least(greatest(coalesce(p_limite, 100), 0), 100)
$$;

revoke all on function public.vacantes_para_visitantes(int) from public, anon, authenticated, service_role;
grant execute on function public.vacantes_para_visitantes(int) to service_role;
