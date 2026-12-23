-- Parte C, de acuerdo con Juan Pablo (en D-064 la tabla era de B): reportes de candidatos sobre una
-- vacante y de empresas sobre quien se postuló, y su cola en el panel (RF-82, RF-100). Ver D-096.
-- Nada se pausa solo: esa parte espera a que Luis la apruebe (D-039).

---------------------------------------------------------------------------------------------------
-- Motivos cerrados (EMPRESA-CIERRE 6.1 y 6.2).
---------------------------------------------------------------------------------------------------
create table public.reporte_motivos (
  clave text primary key check (clave ~ '^[a-z][a-z_]{2,40}$'),
  tipo text not null check (tipo in ('vacante', 'candidato')),
  nivel text not null check (nivel in ('peligro', 'engano', 'otro')),
  texto text not null check (char_length(texto) between 3 and 120),
  -- Habla de una entrevista o de un trato: solo lo elige quien se postuló.
  pide_postulacion boolean not null default false,
  orden smallint not null,
  activo boolean not null default true
);
comment on table public.reporte_motivos is 'Parte C. Motivos para reportar. "No me contrataron" y "No me contestaron" no son motivos.';
alter table public.reporte_motivos enable row level security;
revoke all on public.reporte_motivos from public, anon, authenticated, service_role;
grant select on public.reporte_motivos to authenticated;
create policy "reporte_motivos: quien tiene cuenta los lee" on public.reporte_motivos
  for select to authenticated using ((select auth.uid()) is not null);

insert into public.reporte_motivos (tipo, orden, clave, nivel, pide_postulacion, texto) values
  ('vacante', 1, 'amenazas', 'peligro', true, 'Me amenazaron o me intimidaron'),
  ('vacante', 2, 'acoso', 'peligro', true, 'Acoso u hostigamiento'),
  ('vacante', 3, 'otro_lugar', 'peligro', true, 'Me citaron en un lugar distinto al de la vacante, o en una casa'),
  ('vacante', 4, 'retener_documentos', 'peligro', true, 'Me pidieron entregar documentos originales o mi celular'),
  ('vacante', 5, 'viajar', 'peligro', true, 'Me pidieron viajar o mudarme de inmediato'),
  ('vacante', 6, 'fotos_intimas', 'peligro', true, 'Me pidieron fotos o información íntima'),
  ('vacante', 7, 'oferta_falsa', 'peligro', false, 'Creo que es una oferta falsa para hacer daño'),
  ('vacante', 8, 'dinero', 'engano', false, 'Me pidieron dinero (cuota, curso, uniforme, examen médico)'),
  ('vacante', 9, 'no_era_lo_anunciado', 'engano', true, 'El puesto o el sueldo no eran los anunciados'),
  ('vacante', 10, 'trabajo_sin_pago', 'engano', true, 'Me pidieron trabajar sin pagarme'),
  ('vacante', 11, 'propinas', 'engano', true, 'Se quedan con las propinas'),
  ('vacante', 12, 'empresa_falsa', 'engano', false, 'La empresa no es la que dice ser'),
  ('vacante', 13, 'datos_bancarios', 'engano', false, 'Me pidieron datos bancarios o contraseñas'),
  ('vacante', 14, 'discriminacion', 'otro', false, 'Me hicieron una pregunta discriminatoria'),
  ('vacante', 15, 'mal_trato', 'otro', true, 'Me trataron mal'),
  ('vacante', 16, 'datos_equivocados', 'otro', false, 'La vacante tiene datos equivocados'),
  ('vacante', 17, 'pidieron_contacto', 'otro', true, 'Me pidieron mi contacto antes de la entrevista'),
  ('vacante', 18, 'ya_cubierta', 'otro', false, 'La vacante ya estaba cubierta'),
  ('candidato', 1, 'candidato_amenazas', 'peligro', true, 'Amenazas o acoso'),
  ('candidato', 2, 'candidato_datos_falsos', 'engano', true, 'Documentos o datos falsos'),
  ('candidato', 3, 'candidato_suplantacion', 'engano', true, 'Se hizo pasar por otra persona'),
  ('candidato', 4, 'candidato_ofensas', 'otro', true, 'Lenguaje ofensivo en los mensajes'),
  ('candidato', 5, 'candidato_repetidos', 'otro', true, 'Mensajes repetidos sin relación con la vacante');

---------------------------------------------------------------------------------------------------
-- Los reportes. Solo los lee un administrador: ni la empresa ni el candidato reportado los ven aquí.
---------------------------------------------------------------------------------------------------
create table public.reportes (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('vacante', 'candidato')),
  motivo text not null references public.reporte_motivos (clave),
  -- El del motivo cuando se hizo: si después cambia, este no.
  nivel text not null check (nivel in ('peligro', 'engano', 'otro')),
  -- Null: quien lo hizo borró su cuenta.
  reporta_id uuid references public.perfiles (id) on delete set null,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  sucursal_id uuid references public.sucursales (id) on delete set null,
  vacante_id uuid references public.vacantes (id) on delete set null,
  -- El candidato reportado. Null si es de una vacante o si ya borró su cuenta.
  candidato_id uuid references public.perfiles (id) on delete set null,
  relato text check (char_length(relato) between 1 and 1500),
  ocurrio_en date,
  estado text not null default 'abierto' check (estado in ('abierto', 'procede', 'no_procede')),
  nota text check (char_length(nota) <= 500),
  resuelto_por uuid references public.perfiles (id) on delete set null,
  resuelto_en timestamptz,
  creado_en timestamptz not null default now(),
  check (estado = 'abierto' or (resuelto_en is not null and nota is not null))
);
comment on table public.reportes is
  'Parte C. Reportes sobre una vacante o un candidato. Solo los lee un administrador; a la empresa nunca se le dice quién reportó.';
create index reportes_abiertos on public.reportes (creado_en) where estado = 'abierto';
create index reportes_organizacion on public.reportes (organizacion_id, creado_en desc);
create index reportes_candidato on public.reportes (candidato_id, creado_en desc) where candidato_id is not null;
create index reportes_reporta on public.reportes (reporta_id, creado_en desc);
create index reportes_sucursal on public.reportes (sucursal_id);
create index reportes_vacante on public.reportes (vacante_id);
-- Uno abierto por persona y por cosa.
create unique index reportes_vacante_abierto on public.reportes (reporta_id, vacante_id)
  where estado = 'abierto' and tipo = 'vacante';
create unique index reportes_candidato_abierto on public.reportes (reporta_id, candidato_id)
  where estado = 'abierto' and tipo = 'candidato';

alter table public.reportes enable row level security;
revoke all on public.reportes from public, anon, authenticated, service_role;
grant select on public.reportes to authenticated;
create policy "reportes: solo un administrador los lee" on public.reportes
  for select to authenticated using ((select privado.es_admin()));

---------------------------------------------------------------------------------------------------
-- Reportar.
---------------------------------------------------------------------------------------------------
-- Qué puede reportar quien tiene la sesión. Sin renglón: no existe o no le toca.
--   vacante: p_id es la vacante; cualquier candidato, si alguna vez se publicó o si se postuló.
--   candidato: p_id es la postulación; quien puede verla en la empresa.
create function privado.reportable(p_tipo text, p_id uuid)
returns table (organizacion_id uuid, sucursal_id uuid, vacante_id uuid, candidato_id uuid, se_postulo boolean, titulo text, empresa text, persona text)
language sql
stable
security definer
set search_path = ''
as $$
  select v.organizacion_id, v.sucursal_id, v.id, null::uuid, x.se_postulo, v.titulo, o.nombre_comercial, null::text
    from public.vacantes v
    join public.organizaciones o on o.id = v.organizacion_id
    cross join lateral (select exists (
      select 1 from public.postulaciones p where p.vacante_id = v.id and p.candidato_id = auth.uid()) as se_postulo) x
   where p_tipo = 'vacante' and v.id = p_id and privado.rol_actual() = 'candidato'
     and (v.publicada_en is not null or x.se_postulo)
  union all
  select p.organizacion_id, v.sucursal_id, v.id, p.candidato_id, true, v.titulo, o.nombre_comercial, c.nombre
    from public.postulaciones p
    join public.vacantes v on v.id = p.vacante_id
    join public.organizaciones o on o.id = p.organizacion_id
    join public.perfiles c on c.id = p.candidato_id
   where p_tipo = 'candidato' and p.id = p_id
     and v.sucursal_id in (select privado.mis_sucursales_activas())
$$;

-- Lo que necesita la pantalla para reportar. Null: no existe o no le toca.
create function public.opciones_de_reporte(p_tipo text, p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'titulo', r.titulo, 'empresa', r.empresa, 'persona', r.persona,
    'ya_reportado', exists (
      select 1 from public.reportes x
       where x.reporta_id = auth.uid() and x.tipo = p_tipo and x.estado = 'abierto'
         and case p_tipo when 'vacante' then x.vacante_id = r.vacante_id else x.candidato_id = r.candidato_id end),
    'motivos', (
      select jsonb_agg(jsonb_build_object('clave', m.clave, 'nivel', m.nivel, 'texto', m.texto) order by m.orden)
        from public.reporte_motivos m
       where m.tipo = p_tipo and m.activo and (r.se_postulo or not m.pide_postulacion)))
    from privado.reportable(p_tipo, p_id) r
$$;

create function public.reportar(p_tipo text, p_id uuid, p_motivo text, p_relato text, p_ocurrio date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  m public.reporte_motivos%rowtype;
  nuevo uuid;
begin
  select * into r from privado.reportable(p_tipo, p_id);
  if not found then
    raise exception 'No existe o no te toca' using errcode = 'check_violation', hint = 'no_reportable';
  end if;
  select x.* into m from public.reporte_motivos x
   where x.clave = p_motivo and x.tipo = p_tipo and x.activo and (r.se_postulo or not x.pide_postulacion);
  if m.clave is null then
    raise exception 'Motivo inválido' using errcode = 'check_violation', hint = 'motivo_invalido';
  end if;
  if p_ocurrio > (now() at time zone 'America/Mexico_City')::date then
    raise exception 'La fecha es futura' using errcode = 'check_violation', hint = 'fecha_futura';
  end if;
  -- Dos envíos a la vez de la misma persona no se brincan el tope.
  perform pg_advisory_xact_lock(hashtextextended('reportar:' || auth.uid(), 0));
  if (select count(*) from public.reportes x where x.reporta_id = auth.uid() and x.creado_en > now() - interval '1 day')
     >= privado.ajuste_numero('reportes.por_dia', 10) then
    raise exception 'Demasiados reportes hoy' using errcode = 'check_violation', hint = 'demasiados_reportes';
  end if;
  insert into public.reportes (tipo, motivo, nivel, reporta_id, organizacion_id, sucursal_id, vacante_id, candidato_id, relato, ocurrio_en)
  values (p_tipo, m.clave, m.nivel, auth.uid(), r.organizacion_id, r.sucursal_id, r.vacante_id, r.candidato_id, btrim(p_relato), p_ocurrio)
  on conflict do nothing
  returning id into nuevo;
  if nuevo is null then
    raise exception 'Ya lo reportaste' using errcode = 'check_violation', hint = 'ya_reportado';
  end if;
  -- Sin el relato: trae datos personales (RNF-38).
  perform privado.registrar_auditoria('reporte.crear', 'reporte', nuevo::text, jsonb_build_object('motivo', m.texto));
end;
$$;

---------------------------------------------------------------------------------------------------
-- El panel.
---------------------------------------------------------------------------------------------------
create function public.ver_reporte(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;

alter table public.correo_outbox drop constraint correo_outbox_tipo_check;
alter table public.correo_outbox add constraint correo_outbox_tipo_check check (tipo in (
  'verificacion_resuelta', 'invitacion_equipo', 'acceso_solicitado', 'vacantes_por_vencer',
  'vacantes_sin_atender', 'postulacion_enviada', 'postulacion_movida', 'postulantes_nuevos',
  'seguridad_cambiada', 'pendientes_admin', 'revision_resuelta', 'cuenta_cambiada', 'reporte_resuelto'
));

-- Cerrar un reporte. p_nota es interna. p_mensaje, si lo hay, le llega a la empresa (NT-36).
create function public.resolver_reporte(p_id uuid, p_procede boolean, p_nota text, p_mensaje text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

---------------------------------------------------------------------------------------------------
-- Lo que ya existía y ahora cuenta los reportes.
---------------------------------------------------------------------------------------------------
-- Al borrar una cuenta, de un reporte ya cerrado se va lo que se escribió. Uno abierto lo conserva,
-- sin nombre, hasta que se resuelva (SEGURIDAD-EMPRESAS 8, tema 12).
create function privado.limpiar_reportes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reportes r set relato = null
   where r.estado <> 'abierto' and (r.reporta_id = old.id or r.candidato_id = old.id);
  return old;
end;
$$;
create trigger limpiar_reportes before delete on public.perfiles
  for each row execute function privado.limpiar_reportes();

create or replace function privado.empresas_por_borrar()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select o.id
    from public.organizaciones o
    cross join (select privado.ajuste_numero('limpieza.dias_empresa_cerrada', 90) as dias) c
   where c.dias > 0 and o.estado_seguridad = 'cierre_solicitado'
     and o.cierre_solicitado_en < now() - c.dias * interval '1 day'
     -- Un reporte abierto, o algo pausado o suspendido por seguridad, es un caso abierto.
     and not exists (select 1 from public.reportes r where r.organizacion_id = o.id and r.estado = 'abierto')
     and not exists (select 1 from public.sucursales s where s.organizacion_id = o.id and s.estado_seguridad <> 'normal')
     and not exists (select 1 from public.vacantes v where v.organizacion_id = o.id and v.estado_seguridad <> 'normal')
     -- Las facturas tienen su propio plazo legal.
     and not exists (select 1 from public.solicitudes_factura f where f.organizacion_id = o.id)
     -- Sin la postulación se pierde la llave del video, y quedaría guardado para siempre.
     and not exists (select 1 from public.postulaciones p where p.organizacion_id = o.id and p.video_uid is not null)
$$;

-- Los reportes también llegan en el correo de pendientes (NT-46), los de peligro primero.
create or replace function privado.pendientes_admin()
returns table (clave text, tipo text, empresa text)
language sql
stable
security definer
set search_path = ''
as $$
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
$$;

create or replace function public.avisar_administradores()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevas jsonb;
  cuantas integer;
  total integer;
begin
  -- Dos tareas a la vez no avisan dos veces.
  perform pg_advisory_xact_lock(hashtextextended('avisar_administradores', 0));
  delete from public.avisos_admin a where a.clave not in (select p.clave from privado.pendientes_admin() p);
  with todas as (
    select * from privado.pendientes_admin()
  ), guardadas as (
    insert into public.avisos_admin (clave) select t.clave from todas t on conflict do nothing returning clave
  )
  select count(g.clave), count(*),
         -- Primero los reportes de peligro y la lista 69-B, que es lo más delicado. El correo solo enseña unas cuantas.
         (select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'empresa', x.empresa) order by x.n)
            from (select t2.tipo, t2.empresa,
                         row_number() over (order by t2.tipo <> 'reporte_peligro', t2.tipo <> 'lista_69b', t2.empresa, t2.clave) as n
                    from todas t2 join guardadas g2 using (clave)) x
           where x.n <= 100)
    into cuantas, total, nuevas
    from todas t left join guardadas g using (clave);

  if cuantas > 0 then
    perform privado.encolar_correo('pendientes_admin', u.id, null,
              jsonb_build_object('nuevas', nuevas, 'total', total))
       from auth.users u
       join public.perfiles p on p.id = u.id
      where u.raw_app_meta_data ->> 'rol' = 'admin'
        and (u.banned_until is null or u.banned_until < now())
        and privado.frecuencia_de_avisos(u.id, 'administracion') <> 'nunca';
  end if;
  return cuantas;
end;
$$;

revoke all on function
  privado.reportable(text, uuid), privado.limpiar_reportes(), public.opciones_de_reporte(text, uuid),
  public.reportar(text, uuid, text, text, date), public.ver_reporte(uuid),
  public.resolver_reporte(uuid, boolean, text, text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.opciones_de_reporte(text, uuid), public.reportar(text, uuid, text, text, date),
  public.ver_reporte(uuid), public.resolver_reporte(uuid, boolean, text, text)
  to authenticated;
