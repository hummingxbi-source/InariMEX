-- Parte C · avisos de entrevista (NT-05 y NT-06, RF-43, D-142). Los pidió Juan Pablo (D-115).
-- Salen de un disparador sobre `entrevistas` (de B): sus funciones y columnas no cambian.

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto',
  'mensaje_nuevo', 'acceso_cambiado', 'acceso_nuevo', 'entrevista'
));

-- Para qué horario ya se recordó. Si la entrevista cambia de hora, se vuelve a recordar.
create table public.entrevista_recordatorios (
  entrevista_id uuid primary key references public.entrevistas (id) on delete cascade,
  inicia_en timestamptz not null
);
comment on table public.entrevista_recordatorios is
  'Parte C. Entrevistas que ya se recordaron (NT-06). Nadie la lee directo.';
alter table public.entrevista_recordatorios enable row level security;
revoke all on public.entrevista_recordatorios from public, anon, authenticated, service_role;

create index entrevistas_por_recordar on public.entrevistas (inicia_en)
  where estado in ('propuesta', 'confirmada');

-- Lo que dice el correo. `emitido` va aquí para que un reintento mande exactamente lo mismo.
create function privado.datos_de_entrevista(p_id uuid, p_para text, p_momento text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', e.postulacion_id, 'entrevista', e.id, 'vacante', v.id, 'titulo', v.titulo,
    'empresa', o.nombre_comercial, 'para', p_para, 'momento', p_momento,
    'inicia_en', e.inicia_en, 'duracion_min', e.duracion_min, 'modalidad', e.modalidad,
    'domicilio', case when e.modalidad = 'presencial'
                      then concat_ws(', ', s.domicilio, s.municipio, 'CP ' || s.cp) end,
    'enlace', e.enlace, 'quien_recibe', e.quien_recibe, 'indicaciones', e.indicaciones,
    'confirmada', e.estado = 'confirmada', 'cambios', e.cambios_horario, 'emitido', now())
    from public.entrevistas e
    join public.postulaciones p on p.id = e.postulacion_id
    join public.vacantes v on v.id = p.vacante_id
    join public.organizaciones o on o.id = e.organizacion_id
    left join public.sucursales s on s.id = e.sucursal_id
   where e.id = p_id
$$;

-- NT-05: la empresa agendó, cambió la hora o canceló.
create function privado.avisar_entrevista()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidato uuid;
  momento text;
  ref text := 'entrevista:' || new.id;
begin
  if tg_op = 'INSERT' then
    momento := 'agendada';
    -- "Pasaste a entrevista" sale 10 minutos después: este dice lo mismo y además cuándo.
    perform privado.cancelar_correos('postulacion:' || new.postulacion_id);
  elsif new.inicia_en <> old.inicia_en then
    momento := 'cambiada';
  elsif new.estado = 'cancelada' and old.estado <> 'cancelada' then
    momento := 'cancelada';
  else
    return null;
  end if;
  perform privado.cancelar_correos(ref);
  if new.inicia_en <= now() then return null; end if;

  -- Con menos de un día, este aviso ya es el recordatorio.
  if momento <> 'cancelada' and new.inicia_en <= now() + interval '24 hours' then
    insert into public.entrevista_recordatorios values (new.id, new.inicia_en)
    on conflict (entrevista_id) do update set inicia_en = excluded.inicia_en;
  end if;

  select p.candidato_id into candidato from public.postulaciones p where p.id = new.postulacion_id;
  -- Si la canceló o se retiró, ya lo sabe.
  if candidato is distinct from auth.uid() then
    perform privado.encolar_correo('entrevista', candidato, null,
      privado.datos_de_entrevista(new.id, 'candidato', momento), ref);
  end if;
  return null;
end;
$$;
create trigger avisar_entrevista after insert or update of inicia_en, estado on public.entrevistas
  for each row execute function privado.avisar_entrevista();

-- NT-06: 24 horas antes, al candidato y a la empresa. La llama la tarea de cada minuto.
create function public.recordar_entrevistas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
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

    -- A quien la agendó. Si ya no atiende esa sucursal, a quienes la atienden; si no hay, a los dueños.
    perform privado.encolar_correo('entrevista', q.perfil_id, null,
      privado.datos_de_entrevista(e.id, 'empresa', 'recordatorio'), 'entrevista:' || e.id)
    from (
      with equipo as (
        select m.perfil_id, m.rol = 'dueno' as es_dueno,
               exists (select 1 from public.miembro_sucursales ms
                        where ms.perfil_id = m.perfil_id and ms.sucursal_id = e.sucursal_id) as asignado
          from public.miembros m where m.organizacion_id = e.organizacion_id
      ), opciones as (
        select perfil_id, case when perfil_id = e.creada_por and (asignado or es_dueno) then 1
                               when asignado then 2 when es_dueno then 3 end as orden
          from equipo
      )
      select perfil_id from opciones where orden = (select min(orden) from opciones)
    ) q;
    cuantas := cuantas + 1;
  end loop;
  return cuantas;
end;
$$;

revoke all on function privado.datos_de_entrevista(uuid, text, text), privado.avisar_entrevista(),
  public.recordar_entrevistas() from public, anon, authenticated, service_role;
grant execute on function public.recordar_entrevistas() to service_role;
