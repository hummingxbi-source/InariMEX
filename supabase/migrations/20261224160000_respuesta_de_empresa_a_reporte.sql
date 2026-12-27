-- Parte B · Fase 4 (EMPRESA-CIERRE 3.3, D-096 "falta: que la empresa responda"): la empresa ve el
-- motivo de una pausa por reporte y responde con evidencia. Completa lo que C dejó pendiente al
-- construir los reportes (D-096): la tabla `reportes`, la cola y el pausado ya son de C.
--
-- ╔═══════════════════════════════════════════════════════════════════════════════════════════╗
-- ║ REVISIÓN DE C (Curiel): este archivo agrega una tabla y funciones que LEEN la tabla         ║
-- ║ `reportes` (de C) y crean `reporte_respuestas`. Toca terreno de C, así que según            ║
-- ║ CONTRIBUTING 4 lo revisan los otros dos. Lo acordado con Juan Pablo en la cuestión:         ║
-- ║  • La empresa NUNCA ve quién reportó ni el relato libre: solo el motivo (categoría), el      ║
-- ║    nivel y qué se pausó, y únicamente de reportes YA revisados que procedieron (estado       ║
-- ║    'procede'); los abiertos no se muestran (protege a quien reporta, D-096).                 ║
-- ║  • La respuesta de la empresa se guarda aparte y la lee C en su panel (pendiente de C).      ║
-- ║  • Falta todavía (C): avisar a quien tiene entrevista agendada cuando algo se pausa          ║
-- ║    (NT nuevo; el contenido lo da B) y, si se quiere, adjuntar un archivo de evidencia        ║
-- ║    (hoy la evidencia es texto). Ver PEDIDOS-DE-B-PARA-A-Y-C y D (nueva).                      ║
-- ╚═══════════════════════════════════════════════════════════════════════════════════════════╝

---------------------------------------------------------------------------------------------------
-- La respuesta de la empresa a un reporte que la pausó. Una tabla nueva: no se toca `reportes`.
---------------------------------------------------------------------------------------------------
create table public.reporte_respuestas (
  id uuid primary key default gen_random_uuid(),
  reporte_id uuid not null references public.reportes (id) on delete cascade,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 2000),
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);
comment on table public.reporte_respuestas is
  'Parte B. La respuesta con evidencia de la empresa a un reporte que la pausó (EMPRESA-CIERRE 3.3).';
create index reporte_respuestas_reporte on public.reporte_respuestas (reporte_id, creado_en);

alter table public.reporte_respuestas enable row level security;
revoke all on public.reporte_respuestas from public, anon, authenticated, service_role;
grant select on public.reporte_respuestas to authenticated;

-- La empresa lee sus propias respuestas; el administrador, todas. Nadie escribe directo: solo por
-- `responder_reporte`, que valida el permiso fino (sin política de insert para authenticated).
create policy "reporte_respuestas: la empresa lee las suyas" on public.reporte_respuestas
  for select to authenticated
  using (organizacion_id = (select privado.mi_organizacion()));
create policy "reporte_respuestas: el administrador las lee" on public.reporte_respuestas
  for select to authenticated
  using ((select privado.es_admin()));

---------------------------------------------------------------------------------------------------
-- Lo que la empresa puede ver de un reporte que la pausó: el motivo y el nivel, nunca quién reportó
-- ni el relato. Solo reportes de su organización, de tipo 'vacante', que ya procedieron.
---------------------------------------------------------------------------------------------------
create function public.reportes_de_mi_empresa()
returns table (
  id uuid,
  nivel text,
  motivo text,
  afecta text,
  afectado text,
  estado_seguridad text,
  ocurrio_en date,
  creado_en timestamptz,
  respondido boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.nivel,
    m.texto,
    case when r.vacante_id is not null then 'vacante' else 'sucursal' end,
    coalesce(v.titulo, s.nombre_propio, s.nombre_corto, 'tu empresa'),
    coalesce(v.estado_seguridad, s.estado_seguridad, o.estado_seguridad),
    r.ocurrio_en,
    r.creado_en,
    exists (select 1 from public.reporte_respuestas rr where rr.reporte_id = r.id)
  from public.reportes r
  join public.reporte_motivos m on m.clave = r.motivo
  join public.organizaciones o on o.id = r.organizacion_id
  left join public.sucursales s on s.id = r.sucursal_id
  left join public.vacantes v on v.id = r.vacante_id
  where r.tipo = 'vacante'
    and r.estado = 'procede'
    and r.organizacion_id = (select privado.mi_organizacion())
    and (
      (select privado.mi_rol_en_organizacion()) = 'dueno'
      or r.sucursal_id in (select privado.mis_sucursales())
    )
  order by r.creado_en desc
$$;

comment on function public.reportes_de_mi_empresa() is
  'Parte B. Reportes que pausaron a la empresa, sin quién reportó (EMPRESA-CIERRE 3.3). Solo motivo y nivel.';

---------------------------------------------------------------------------------------------------
-- La empresa responde con evidencia (texto). Solo sobre un reporte suyo que procedió, y solo el
-- dueño o el encargado de la sucursal afectada. Pistas: sin_permiso · sin_reporte · texto_invalido.
---------------------------------------------------------------------------------------------------
create function public.responder_reporte(p_reporte_id uuid, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reportes;
begin
  if char_length(btrim(coalesce(p_texto, ''))) not between 1 and 2000 then
    raise exception 'Escribe tu respuesta' using errcode = 'check_violation', hint = 'texto_invalido';
  end if;
  select * into r from public.reportes
   where id = p_reporte_id and tipo = 'vacante' and estado = 'procede'
     and organizacion_id = (select privado.mi_organizacion());
  if not found then
    raise exception 'No encontramos ese reporte' using errcode = 'no_data_found', hint = 'sin_reporte';
  end if;
  if (select privado.mi_rol_en_organizacion()) is distinct from 'dueno'
     and (r.sucursal_id is null or r.sucursal_id not in (select privado.mis_sucursales())) then
    raise exception 'No puedes responder este reporte'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  insert into public.reporte_respuestas (reporte_id, organizacion_id, texto, creado_por)
  values (r.id, r.organizacion_id, btrim(p_texto), auth.uid());
end;
$$;

comment on function public.responder_reporte(uuid, text) is
  'Parte B. La empresa responde con evidencia a un reporte que la pausó (EMPRESA-CIERRE 3.3).';

revoke all on function
  public.reportes_de_mi_empresa(), public.responder_reporte(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.reportes_de_mi_empresa(), public.responder_reporte(uuid, text)
  to authenticated;
