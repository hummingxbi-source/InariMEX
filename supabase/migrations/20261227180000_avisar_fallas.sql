-- Parte C: correo a los administradores cuando el servidor empieza a fallar (RNF-53). Ver D-151.

alter table public.errores_app add column avisado_en timestamptz;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado', 'acceso_nuevo', 'entrevista', 'falla_servidor'
));

-- Como los pendientes: el panel ya es la lista, no se copia al centro de avisos.
drop trigger copiar_a_avisos on public.correo_outbox;
create trigger copiar_a_avisos
  after insert on public.correo_outbox
  for each row
  when (new.perfil_id is not null and new.enviar_desde <= now()
        and new.tipo not in ('postulacion_movida', 'postulantes_nuevos', 'pendientes_admin', 'falla_servidor'))
  execute function privado.copiar_correo_a_avisos();

-- `pendientes_admin` se había perdido en 20261223170000: el correo salía sin su enlace para apagarlo.
create or replace function privado.categoria_de_correo(p_tipo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_tipo
    when 'postulacion_movida' then 'postulaciones'
    when 'postulantes_nuevos' then 'postulantes'
    when 'mensaje_nuevo' then 'postulaciones'
    when 'pendientes_admin' then 'administracion'
    when 'falla_servidor' then 'administracion'
  end
$$;

-- Qué se avisa: lo que ya pasó 3 veces, o una tarea programada desde la primera, porque algunas corren
-- una vez al día o a la semana. Si sigue fallando a los 7 días, se recuerda. Devuelve cuántas.
create function public.avisar_fallas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallas jsonb;
  cuantas integer;
begin
  -- Marcar y leer en la misma instrucción: dos tareas a la vez no avisan dos veces.
  with nuevas as (
    update public.errores_app e set avisado_en = now()
     where e.origen = 'servidor' and (e.cuantos >= 3 or e.ruta like 'tarea %')
       and e.ultima_vez > now() - interval '1 day'
       and (e.avisado_en is null or e.avisado_en < now() - interval '7 days')
    returning e.huella, e.ruta, e.texto, e.cuantos
  )
  select count(*), (select jsonb_agg(jsonb_build_object('donde', x.ruta, 'texto', x.texto, 'cuantos', x.cuantos)
                                     order by x.cuantos desc, x.huella)
                      from (select * from nuevas order by cuantos desc, huella limit 20) x)
    into cuantas, fallas
    from nuevas;

  if cuantas > 0 then
    perform privado.encolar_correo('falla_servidor', u.id, null,
              jsonb_build_object('fallas', fallas, 'total', cuantas))
       from auth.users u
       join public.perfiles p on p.id = u.id
      where u.raw_app_meta_data ->> 'rol' = 'admin'
        and (u.banned_until is null or u.banned_until < now())
        and privado.frecuencia_de_avisos(u.id, 'administracion') <> 'nunca';
  end if;
  return cuantas;
end;
$$;
revoke all on function public.avisar_fallas() from public, anon, authenticated, service_role;
grant execute on function public.avisar_fallas() to service_role;
