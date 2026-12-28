-- Parte C: las solicitudes de headhunting llegan al panel (RF-71, NT-18, NT-19). Ver D-154.
-- Las tablas `headhunting_solicitudes` y `headhunting_ternas` son de B (D-063) y no cambian.

-- Lo que pasó con cada solicitud: cambios de estado y notas internas. La empresa no lo ve.
create table public.headhunting_seguimiento (
  id bigint generated always as identity primary key,
  solicitud_id uuid not null references public.headhunting_solicitudes (id) on delete cascade,
  autor_id uuid references public.perfiles (id) on delete set null,
  -- Null: es solo una nota.
  estado text check (estado in ('en_busqueda', 'terna_lista', 'cerrada', 'cancelada')),
  resultado text check (resultado in ('ganada', 'perdida')),
  nota text check (char_length(btrim(nota)) between 1 and 500),
  -- Lo que se le escribió a la empresa.
  mensaje text check (char_length(btrim(mensaje)) between 1 and 500),
  creado_en timestamptz not null default now(),
  check (estado is not null or nota is not null),
  check ((resultado is not null) = (estado is not distinct from 'cerrada'))
);
comment on table public.headhunting_seguimiento is
  'Parte C. Cambios de estado y notas internas de cada solicitud de headhunting. Solo administradores.';
create index headhunting_seguimiento_solicitud on public.headhunting_seguimiento (solicitud_id, id);
create index headhunting_seguimiento_autor on public.headhunting_seguimiento (autor_id);
alter table public.headhunting_seguimiento enable row level security;
revoke all on public.headhunting_seguimiento from public, anon, authenticated, service_role;
grant select on public.headhunting_seguimiento to authenticated;
create policy "headhunting_seguimiento: admin lee" on public.headhunting_seguimiento
  for select to authenticated using ((select privado.es_admin()));

-- Lo que espera a un administrador: una solicitud nueva, o una terna que la empresa ya contestó (con
-- alguien que le interesa, o con todos descartados).
create function privado.headhunting_por_atender()
returns table (id uuid, organizacion_id uuid, espera text, clave text, desde timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select h.id, h.organizacion_id, 'headhunting', 'headhunting:' || h.id, h.creado_en
    from public.headhunting_solicitudes h where h.estado = 'recibida'
  union all
  select h.id, h.organizacion_id, 'terna_contestada',
         'terna:' || h.id || ':' || coalesce((select max(s.id) from public.headhunting_seguimiento s
                                               where s.solicitud_id = h.id and s.estado = 'terna_lista'), 0),
         h.actualizado_en
    from public.headhunting_solicitudes h
   where h.estado = 'terna_lista'
     and (select bool_or(t.respuesta = 'interesa') or bool_and(t.respuesta is not null)
            from public.headhunting_ternas t where t.solicitud_id = h.id)
$$;

create function public.lista_headhunting()
returns table (id uuid, empresa_id uuid, empresa text, puesto text, plazas smallint, estado text,
               espera text, desde timestamptz, responsable text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select h.id, o.id, o.nombre_comercial, h.puesto, h.plazas, h.estado, a.espera, a.desde,
           -- Quien empezó la búsqueda es quien la atiende.
           (select p.nombre from public.headhunting_seguimiento s join public.perfiles p on p.id = s.autor_id
             where s.solicitud_id = h.id and s.estado = 'en_busqueda' order by s.id desc limit 1),
           h.creado_en
      from public.headhunting_solicitudes h
      join public.organizaciones o on o.id = h.organizacion_id
      left join privado.headhunting_por_atender() a on a.id = h.id
     order by a.espera is null, h.estado in ('cerrada', 'cancelada'), h.creado_en desc
     limit 200;
end;
$$;

create function public.ver_headhunting(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return (
    select jsonb_build_object(
      'id', h.id, 'puesto', h.puesto, 'sector', h.sector, 'plazas', h.plazas, 'sueldo_min', h.sueldo_min,
      'sueldo_max', h.sueldo_max, 'detalles', h.detalles, 'estado', h.estado, 'creado_en', h.creado_en,
      'empresa', jsonb_build_object('id', o.id, 'nombre', o.nombre_comercial),
      'sucursal', coalesce(s.nombre_propio, s.nombre_corto), 'municipio', s.municipio,
      'pidio', case when q.id is not null then jsonb_build_object('id', q.id, 'nombre', q.nombre) end,
      'terna', (select coalesce(jsonb_agg(jsonb_build_object(
                  'posicion', t.posicion, 'nombre', t.nombre, 'resumen', t.resumen, 'respuesta', t.respuesta,
                  'candidato_id', t.candidato_id) order by t.posicion), '[]')
                  from public.headhunting_ternas t where t.solicitud_id = h.id),
      'seguimiento', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', x.id, 'estado', x.estado, 'resultado', x.resultado, 'nota', x.nota, 'mensaje', x.mensaje,
                  'autor', p.nombre, 'creado_en', x.creado_en) order by x.id desc), '[]')
                  from public.headhunting_seguimiento x left join public.perfiles p on p.id = x.autor_id
                 where x.solicitud_id = h.id))
      from public.headhunting_solicitudes h
      join public.organizaciones o on o.id = h.organizacion_id
      join public.sucursales s on s.id = h.sucursal_id
      left join public.perfiles q on q.id = h.creada_por
     where h.id = p_id);
end;
$$;

-- `p_de` es el estado que vio quien decide: si alguien más ya lo movió, no se mueve otra vez.
create function public.mover_headhunting(
  p_id uuid, p_de text, p_a text, p_resultado text default null, p_nota text default null, p_mensaje text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.headhunting_solicitudes%rowtype;
begin
  perform privado.exigir_admin();
  select * into h from public.headhunting_solicitudes x where x.id = p_id for update;
  if h.id is null or h.estado is distinct from p_de
     or not coalesce(case h.estado
          when 'recibida' then p_a in ('en_busqueda', 'cancelada')
          when 'en_busqueda' then p_a in ('terna_lista', 'cerrada')
          when 'terna_lista' then p_a in ('en_busqueda', 'cerrada')
          else p_a = 'en_busqueda' end, false) then
    raise exception 'Ese cambio ya no se puede hacer' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  if p_a = 'cancelada' and nullif(btrim(p_mensaje), '') is null then
    raise exception 'Escribe el motivo' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  if p_a = 'terna_lista' and not exists (select 1 from public.headhunting_ternas t where t.solicitud_id = p_id) then
    raise exception 'La terna está vacía' using errcode = 'check_violation', hint = 'terna_vacia';
  end if;

  -- Cada terna que se manda empieza sin contestar, aunque repita a alguien.
  if p_a = 'terna_lista' then
    update public.headhunting_ternas t set respuesta = null where t.solicitud_id = p_id;
  end if;
  update public.headhunting_solicitudes x set estado = p_a where x.id = p_id;
  insert into public.headhunting_seguimiento (solicitud_id, autor_id, estado, resultado, nota, mensaje)
  values (p_id, auth.uid(), p_a, p_resultado, nullif(btrim(p_nota), ''), nullif(btrim(p_mensaje), ''));
  -- Sin la nota ni el mensaje: pueden traer datos personales (RNF-38).
  perform privado.registrar_auditoria('headhunting.mover', 'headhunting', p_id::text, jsonb_build_object('a', p_a));

  -- Al dueño y al encargado de esa sucursal: los mismos que la pueden ver. Si cambia otra vez antes de
  -- que salga el correo, solo llega lo último.
  perform privado.cancelar_correos('headhunting:' || p_id);
  perform privado.encolar_correo('headhunting', m.perfil_id, null, jsonb_build_object(
            'puesto', h.puesto, 'mensaje', nullif(btrim(p_mensaje), ''),
            'momento', case when p_a = 'en_busqueda' and p_de <> 'recibida' then 'otra_vez' else p_a end),
            'headhunting:' || p_id)
     from public.miembros m
    where m.organizacion_id = h.organizacion_id
      and (m.rol = 'dueno' or (m.rol = 'encargado' and exists (
        select 1 from public.miembro_sucursales ms where ms.perfil_id = m.perfil_id and ms.sucursal_id = h.sucursal_id)));
end;
$$;

create function public.anotar_headhunting(p_id uuid, p_nota text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  insert into public.headhunting_seguimiento (solicitud_id, autor_id, nota) values (p_id, auth.uid(), btrim(p_nota));
end;
$$;

revoke all on function privado.headhunting_por_atender(), public.lista_headhunting(), public.ver_headhunting(uuid),
  public.mover_headhunting(uuid, text, text, text, text, text), public.anotar_headhunting(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.lista_headhunting(), public.ver_headhunting(uuid),
  public.mover_headhunting(uuid, text, text, text, text, text), public.anotar_headhunting(uuid, text) to authenticated;

-- Igual que antes, más el headhunting.
create or replace function privado.pendientes_admin()
 RETURNS TABLE(clave text, tipo text, empresa text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  with pendientes as (
    select 'empresa' as tipo, o.id, o.id as organizacion_id, o.nombre_comercial as empresa
      from public.organizaciones o
     where o.estado_verificacion = 'en_revision'
    union all
    select 'sucursal', s.id, o.id, o.nombre_comercial
      from public.sucursales s join public.organizaciones o on o.id = s.organizacion_id
     where s.estado_verificacion = 'pendiente' and s.estado = 'activa'
       and s.domicilio is not null and s.cp is not null and o.estado_verificacion = 'verificada'
    union all
    select 'rfc', r.id, o.id, o.nombre_comercial
      from public.organizacion_rfc r join public.organizaciones o on o.id = r.organizacion_id
     where r.estado = 'pendiente' and r.constancia_path is not null and o.estado_verificacion = 'verificada'
  )
  select p.tipo || ':' || p.id || ':' || coalesce((
           select max(v.id) from public.verificaciones v
            where v.organizacion_id = p.organizacion_id and v.tipo = 'resolucion'
              and v.sucursal_id is not distinct from case when p.tipo = 'sucursal' then p.id end
              and v.rfc_id is not distinct from case when p.tipo = 'rfc' then p.id end
         ), 0), p.tipo, p.empresa
    from pendientes p
  union all
  select 'vacante:' || v.id || ':' || extract(epoch from v.enviada_a_revision_en), 'vacante', o.nombre_comercial
    from public.vacantes v join public.organizaciones o on o.id = v.organizacion_id
   where v.estado = 'en_revision'
  union all
  select 'cambio:' || c.id, 'cambio', o.nombre_comercial
    from public.cambios_por_revisar c
    join public.organizaciones o on o.id = c.organizacion_id
    left join public.vacantes v on v.id = c.vacante_id
    left join public.sucursales s on s.id = c.sucursal_id
   where c.estado = 'pendiente' and (v.estado in ('publicada', 'pausada') or s.estado = 'activa')
  union all
  select 'lista_69b:' || c.rfc_id || ':' || c.situacion, 'lista_69b', c.empresa
    from privado.coincidencias_69b() c
  union all
  select 'reporte:' || r.id, case r.nivel when 'peligro' then 'reporte_peligro' else 'reporte' end, o.nombre_comercial
    from public.reportes r join public.organizaciones o on o.id = r.organizacion_id
   where r.estado = 'abierto'
  union all
  select 'respuesta:' || a.ultima, 'respuesta_reporte', o.nombre_comercial
    from privado.respuestas_por_revisar() a join public.organizaciones o on o.id = a.organizacion_id
  union all
  select h.clave, h.espera, o.nombre_comercial
    from privado.headhunting_por_atender() h join public.organizaciones o on o.id = h.organizacion_id
$$;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado', 'acceso_nuevo', 'entrevista', 'falla_servidor', 'headhunting'
));
