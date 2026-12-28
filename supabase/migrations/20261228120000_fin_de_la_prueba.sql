-- Parte C · Avisar al dueño que su prueba gratis está por terminar (NT-13, RN-08, D-160).

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado', 'acceso_nuevo', 'entrevista', 'falla_servidor', 'headhunting',
  'invitacion_vacante', 'vacantes_para_ti', 'prueba_por_terminar'
));

-- Qué aviso ya se mandó de cada prueba: 3 (faltan 3 días) o 0 (último día).
create table public.prueba_avisos (
  organizacion_id uuid primary key references public.organizaciones (id) on delete cascade,
  vence_en timestamptz not null,
  aviso smallint not null check (aviso in (0, 3))
);
comment on table public.prueba_avisos is 'Parte C. Último aviso de fin de prueba que se mandó (NT-13). Solo la usa la tarea.';
alter table public.prueba_avisos enable row level security;
revoke all on public.prueba_avisos from public, anon, authenticated, service_role;

/** La corre la tarea diaria. Si se salta un día o corre dos veces, cada aviso sale una sola vez. */
create function public.avisar_fin_de_prueba(p_ahora timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  avisadas integer;
begin
  with por_terminar as (
    select p.organizacion_id, p.vence_en, o.nombre_comercial,
           (p.vence_en at time zone 'America/Mexico_City')::date
             - (p_ahora at time zone 'America/Mexico_City')::date as dias,
           -- El último aviso sale antes de que termine, aunque termine de madrugada.
           case when p.vence_en <= p_ahora + interval '1 day' then 0 else 3 end as aviso
      from public.organizacion_plan p
      join public.organizaciones o on o.id = p.organizacion_id and o.estado_seguridad = 'normal'
     where p.estado = 'prueba' and p.vence_en > p_ahora
  ), nuevas as (
    insert into public.prueba_avisos as a (organizacion_id, vence_en, aviso)
    select t.organizacion_id, t.vence_en, t.aviso from por_terminar t where t.dias <= 3
    on conflict (organizacion_id) do update set vence_en = excluded.vence_en, aviso = excluded.aviso
     where a.vence_en <> excluded.vence_en or a.aviso > excluded.aviso
    returning a.organizacion_id
  ), encolados as (
    select privado.encolar_correo('prueba_por_terminar', m.perfil_id, null, jsonb_build_object(
             'empresa', t.nombre_comercial, 'dias', t.dias, 'termina', t.vence_en,
             'vacantes', (select count(*) from public.vacantes v
                           where v.organizacion_id = t.organizacion_id and v.estado = 'publicada')
           ))
      from nuevas n
      join por_terminar t on t.organizacion_id = n.organizacion_id
      join public.miembros m on m.organizacion_id = n.organizacion_id and m.rol = 'dueno'
  )
  select count(*) into avisadas from encolados;
  return avisadas;
end;
$$;

revoke all on function public.avisar_fin_de_prueba(timestamptz) from public, anon, authenticated;
grant execute on function public.avisar_fin_de_prueba(timestamptz) to service_role;
