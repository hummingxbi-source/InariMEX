-- Parte C · corregir el resultado de un reporte ya cerrado (RF-82, D-146). Si la empresa demuestra que fue un error,
-- el reporte deja de contar en su historial. Lo que se decidió antes no se borra: queda con su nota.

create table public.reporte_correcciones (
  id bigint generated always as identity primary key,
  reporte_id uuid not null references public.reportes (id) on delete cascade,
  estado text not null check (estado in ('procede', 'no_procede')),
  nota text not null check (char_length(btrim(nota)) between 1 and 500),
  hecha_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
comment on table public.reporte_correcciones is
  'Parte C. Cada cambio al resultado de un reporte ya cerrado. `reportes.nota` conserva la primera decisión.';
create index reporte_correcciones_reporte on public.reporte_correcciones (reporte_id);
create index reporte_correcciones_hecha_por on public.reporte_correcciones (hecha_por);

-- Nadie la lee ni la escribe directo: solo por `ver_reporte` y `corregir_reporte`.
alter table public.reporte_correcciones enable row level security;
revoke all on public.reporte_correcciones from public, anon, authenticated, service_role;
create policy "reporte_correcciones: solo un administrador las lee" on public.reporte_correcciones
  for select to authenticated using ((select privado.es_admin()));

-- Salió de `resolver_reporte`, sin cambios, para usarla también al corregir.
create function privado.mensaje_de_reporte(r public.reportes, p_mensaje text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if r.tipo = 'vacante' and nullif(btrim(p_mensaje), '') is not null then
    perform privado.encolar_correo('reporte_resuelto', m.perfil_id, null, jsonb_build_object(
              'vacante', (select v.titulo from public.vacantes v where v.id = r.vacante_id), 'mensaje', btrim(p_mensaje)))
       from public.miembros m
      where m.organizacion_id = r.organizacion_id
        and (m.rol = 'dueno' or (m.rol = 'encargado' and exists (
          select 1 from public.miembro_sucursales ms where ms.perfil_id = m.perfil_id and ms.sucursal_id = r.sucursal_id)));
  end if;
end;
$$;
revoke all on function privado.mensaje_de_reporte(public.reportes, text) from public, anon, authenticated, service_role;

create function public.corregir_reporte(p_id uuid, p_procede boolean, p_nota text, p_mensaje text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reportes%rowtype;
  nuevo text := case when p_procede then 'procede' else 'no_procede' end;
begin
  perform privado.exigir_admin();
  if nullif(btrim(p_nota), '') is null then
    raise exception 'Escribe por qué cambia' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  -- Solo de un resultado al otro: uno abierto se cierra con `resolver_reporte`.
  update public.reportes x set estado = nuevo
   where x.id = p_id and x.estado in ('procede', 'no_procede') and x.estado <> nuevo
   returning * into r;
  if r.id is null then
    raise exception 'Ya no está así' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  insert into public.reporte_correcciones (reporte_id, estado, nota, hecha_por)
  values (r.id, nuevo, btrim(p_nota), auth.uid());
  perform privado.registrar_auditoria('reporte.corregir', 'reporte', r.id::text, jsonb_build_object('estado', nuevo));
  perform privado.mensaje_de_reporte(r, p_mensaje);
end;
$$;
revoke all on function public.corregir_reporte(uuid, boolean, text, text) from public, anon, authenticated, service_role;
grant execute on function public.corregir_reporte(uuid, boolean, text, text) to authenticated;

-- Igual que antes; el correo ahora sale de `mensaje_de_reporte`.
CREATE OR REPLACE FUNCTION public.resolver_reporte(p_id uuid, p_procede boolean, p_nota text, p_mensaje text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.reportes%rowtype;
begin
  perform privado.exigir_admin();
  if nullif(btrim(p_nota), '') is null then
    raise exception 'Escribe qué decidiste' using errcode = 'check_violation', hint = 'falta_motivo';
  end if;
  update public.reportes x
     set estado = case when p_procede then 'procede' else 'no_procede' end, nota = btrim(p_nota),
         resuelto_por = auth.uid(), resuelto_en = now(),
         -- Si quien lo contó ya borró su cuenta, lo que escribió se guardaba solo hasta aquí.
         relato = case when x.reporta_id is not null and (x.tipo = 'vacante' or x.candidato_id is not null) then x.relato end
   where x.id = p_id and x.estado = 'abierto'
   returning * into r;
  if r.id is null then
    raise exception 'Ya se resolvió' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  perform privado.registrar_auditoria('reporte.resolver', 'reporte', r.id::text, jsonb_build_object('estado', r.estado));

  perform privado.mensaje_de_reporte(r, p_mensaje);
end;
$function$;

-- Igual que antes, más `correcciones`.
CREATE OR REPLACE FUNCTION public.ver_reporte(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r jsonb;
begin
  perform privado.exigir_admin();
  select jsonb_build_object(
    'id', x.id, 'tipo', x.tipo, 'nivel', x.nivel, 'motivo', m.texto, 'relato', x.relato,
    'ocurrio_en', x.ocurrio_en, 'creado_en', x.creado_en, 'estado', x.estado, 'nota', x.nota,
    'resuelto_en', x.resuelto_en,
    'empresa', jsonb_build_object('id', o.id, 'nombre', o.nombre_comercial, 'seguridad', o.estado_seguridad),
    'sucursal', case when s.id is not null then
      jsonb_build_object('id', s.id, 'nombre', coalesce(s.nombre_propio, s.nombre_corto), 'seguridad', s.estado_seguridad) end,
    'vacante', case when v.id is not null then
      jsonb_build_object('id', v.id, 'nombre', v.titulo, 'seguridad', v.estado_seguridad) end,
    'candidato', case when c.id is not null then jsonb_build_object('id', c.id, 'nombre', c.nombre) end,
    'reporta', case when q.id is not null then jsonb_build_object('id', q.id, 'nombre', q.nombre) end,
    -- De otras personas sobre lo mismo, en 90 días (EMPRESA-CIERRE 3).
    'otros', (select count(distinct y.reporta_id) from public.reportes y
               where y.id <> x.id and y.tipo = x.tipo and y.estado <> 'no_procede'
                 and y.reporta_id is distinct from x.reporta_id and y.creado_en > now() - interval '90 days'
                 and case x.tipo when 'vacante' then y.sucursal_id = x.sucursal_id else y.candidato_id = x.candidato_id end),
    -- Lo que contestó la empresa, de la primera a la última. `nueva`: nadie la ha revisado.
    'respuestas', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', a.id, 'texto', a.texto, 'creado_en', a.creado_en, 'nombre', p.nombre,
                 'nueva', x.respuesta_vista_en is null or a.creado_en > x.respuesta_vista_en) order by a.creado_en, a.id), '[]')
               from public.reporte_respuestas a left join public.perfiles p on p.id = a.creado_por
              where a.reporte_id = x.id),
    -- Si el resultado cambió después de cerrarlo, de la primera vez a la última.
    'correcciones', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', k.id, 'estado', k.estado, 'nota', k.nota, 'creado_en', k.creado_en) order by k.id), '[]')
               from public.reporte_correcciones k where k.reporte_id = x.id),
    'descartados_de_quien_reporta', (select count(*) from public.reportes y
               where y.reporta_id = x.reporta_id and y.estado = 'no_procede' and y.id <> x.id))
    into r
    from public.reportes x
    join public.reporte_motivos m on m.clave = x.motivo
    join public.organizaciones o on o.id = x.organizacion_id
    left join public.sucursales s on s.id = x.sucursal_id
    left join public.vacantes v on v.id = x.vacante_id
    left join public.perfiles c on c.id = x.candidato_id
    left join public.perfiles q on q.id = x.reporta_id
   where x.id = p_id;
  return r;
end;
$function$;
