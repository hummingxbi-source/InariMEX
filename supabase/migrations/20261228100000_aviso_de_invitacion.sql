-- Parte C · Avisar a la persona cuando una empresa la invita a postularse (NT-08, RF-62, D-158).
-- La tabla `invitaciones` es de B y no cambia.

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado', 'acceso_nuevo', 'entrevista', 'falla_servidor', 'headhunting',
  'invitacion_vacante'
));

-- "Vacantes para ti": se apaga aparte de los avisos de sus postulaciones.
alter table public.preferencias_aviso drop constraint preferencias_aviso_categoria_check;
alter table public.preferencias_aviso add constraint preferencias_aviso_categoria_check
  check (categoria in ('postulaciones', 'postulantes', 'administracion', 'vacantes'));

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
    when 'invitacion_vacante' then 'vacantes'
    when 'pendientes_admin' then 'administracion'
    when 'falla_servidor' then 'administracion'
  end
$$;

create or replace function public.mis_preferencias_avisos()
returns table (categoria text, frecuencia text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.categoria, coalesce(p.frecuencia, 'siempre')
    from unnest(case when privado.es_admin() then array['administracion']
                     when privado.rol_actual() = 'candidato' then array['postulaciones', 'vacantes']
                     when privado.rol_actual() = 'empresa' then array['postulantes'] end)
         with ordinality as c (categoria, orden)
    left join public.preferencias_aviso p on p.perfil_id = auth.uid() and p.categoria = c.categoria
   order by c.orden
$$;

-- La campana siempre la muestra; el correo solo si no lo apagó. Por eso no se copia sola.
drop trigger copiar_a_avisos on public.correo_outbox;
create trigger copiar_a_avisos
  after insert on public.correo_outbox
  for each row
  when (new.perfil_id is not null and new.enviar_desde <= now()
        and new.tipo not in ('postulacion_movida', 'postulantes_nuevos', 'pendientes_admin', 'falla_servidor',
                             'invitacion_vacante'))
  execute function privado.copiar_correo_a_avisos();

create function privado.avisar_invitacion_a_vacante()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  datos jsonb;
  referencia text;
begin
  if tg_op <> 'INSERT' then
    -- Ya contestó o ya no existe: el aviso que nadie ha visto sobra.
    perform privado.cancelar_correos('invitacion_vacante:' || old.id);
    return null;
  end if;
  referencia := 'invitacion_vacante:' || new.id;
  select jsonb_build_object('vacante', v.id, 'titulo', v.titulo, 'empresa', o.nombre_comercial,
                            'municipio', v.municipio, 'vence_en', new.vence_en)
    into datos
    from public.vacantes v
    join public.organizaciones o on o.id = v.organizacion_id
   where v.id = new.vacante_id;
  perform privado.avisar_en_app(new.candidato_id, 'invitacion_vacante', datos, referencia);
  if privado.frecuencia_de_avisos(new.candidato_id, 'vacantes') <> 'nunca' then
    perform privado.encolar_correo('invitacion_vacante', new.candidato_id, null, datos, referencia);
  end if;
  return null;
end;
$$;
create trigger avisar_invitacion after insert on public.invitaciones
  for each row when (new.estado = 'enviada') execute function privado.avisar_invitacion_a_vacante();
create trigger cancelar_aviso_al_contestar after update of estado on public.invitaciones
  for each row when (old.estado = 'enviada' and new.estado <> 'enviada')
  execute function privado.avisar_invitacion_a_vacante();
create trigger cancelar_aviso_al_borrar after delete on public.invitaciones
  for each row execute function privado.avisar_invitacion_a_vacante();

revoke all on function privado.avisar_invitacion_a_vacante() from public, anon, authenticated, service_role;
