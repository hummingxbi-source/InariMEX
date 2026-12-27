-- Parte A · D-136: el candidato abre una vacante que no puede ver y la app le dice si está en pausa
-- ("No disponible por ahora") o si ya terminó. RLS la esconde igual en los dos casos, así que hace
-- falta preguntarlo aparte. Solo contesta sí o no: nunca el motivo ni quién la pausó, para no acusar a
-- nadie (SEGURIDAD-EMPRESAS 4). No cambia tablas ni políticas.
create function public.vacante_en_pausa(p_vacante_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(privado.rol_actual() = 'candidato', false) and exists (
    select 1
      from public.vacantes v
      join public.sucursales s on s.id = v.sucursal_id
      join public.organizaciones o on o.id = v.organizacion_id
     where v.id = p_vacante_id
       and v.estado in ('publicada', 'pausada')
       -- Lo oculto por un reporte recupera sus días al volver, aunque la fecha ya haya pasado.
       and (v.vence_en > now() or v.oculta_desde is not null)
       -- Estas ya no vuelven: no es una pausa.
       and s.estado = 'activa'
       and o.estado_seguridad in ('normal', 'pausada')
       and (
         v.estado = 'pausada'
         or v.estado_seguridad <> 'normal'
         or v.sucursal_id in (select privado.sucursales_ocultas())
       )
  )
$$;

comment on function public.vacante_en_pausa(uuid) is
  'Parte A. Para el candidato: la vacante existe y está en pausa. Sin motivo (D-136).';

revoke all on function public.vacante_en_pausa(uuid) from public, anon, authenticated, service_role;
grant execute on function public.vacante_en_pausa(uuid) to authenticated;
