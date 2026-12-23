-- Parte C: el correo de invitación (NT-33) nombra todas las sucursales, no solo la primera. Una
-- invitación puede traer varias desde D-103. Ver D-110.
-- Es la misma función de 20261222200000; solo agrega 'sucursales'. 'sucursal' se queda para que el
-- Worker anterior siga armando el correo mientras se publica el nuevo.
create or replace function privado.avisar_invitacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa text;
begin
  select o.nombre_comercial into v_empresa
    from public.organizaciones o
   where o.id = new.organizacion_id and o.estado_verificacion = 'verificada';
  if v_empresa is null
     or (select count(*) from public.invitaciones_equipo i
          where i.organizacion_id = new.organizacion_id and i.creado_en > now() - interval '1 day')
        > privado.ajuste_numero('correo_invitaciones_por_dia', 20)
     or (select count(*) from public.correo_outbox c
          where c.correo = new.correo and c.creado_en > now() - interval '1 day')
        >= privado.ajuste_numero('correo_por_direccion_por_dia', 3) then
    return null;
  end if;
  perform privado.encolar_correo(
    'invitacion_equipo', null, new.correo,
    jsonb_build_object(
      'empresa', v_empresa,
      'sucursal', (select coalesce(s.nombre_propio, s.nombre_corto)
                     from public.sucursales s where s.id = new.sucursal_id),
      'sucursales', (select jsonb_agg(coalesce(s.nombre_propio, s.nombre_corto) order by s.nombre_corto)
                       from public.sucursales s
                      where s.organizacion_id = new.organizacion_id
                        and s.id = any(array_prepend(new.sucursal_id, new.sucursales_extra))),
      'rol', new.rol
    ),
    'invitacion:' || new.id
  );
  return null;
end;
$$;
