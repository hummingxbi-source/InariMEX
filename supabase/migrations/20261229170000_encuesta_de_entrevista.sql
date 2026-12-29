-- Parte A · la encuesta después de la entrevista (RF-101, D-040, D-053, SEGURIDAD-EMPRESAS 5; D-193).
--
--   1. Seis preguntas un día después de la entrevista y una más a los 15 días. Solo contesta quien tuvo
--      la entrevista, una vez por proceso, sin comentarios abiertos.
--   2. Lo grave le llega a Luis en su cola de reportes, que ya existe (C, D-096). Aquí no se pausa nada.
--   3. Los resultados solo los lee un administrador, por empresa y sin decir quién contestó. Que los vea
--      la empresa (con 5 respuestas) o los candidatos (con 10) es para después de febrero.
--
-- Se cambian en `config`, sin programar:
--   encuesta.dias_primera (1)         días después de la entrevista para las seis preguntas. 0 apaga todo
--   encuesta.dias_ultima (15)         días después de la entrevista para "¿Te dieron una respuesta?"
--   encuesta.dias_para_contestar (30) cuánto tiempo se queda abierta cada una

---------------------------------------------------------------------------------------------------
-- 1. Lo que contestó
---------------------------------------------------------------------------------------------------
create table public.encuestas_entrevista (
  -- Una por persona y por proceso.
  postulacion_id uuid primary key references public.postulaciones (id) on delete cascade,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  entrevista_id uuid references public.entrevistas (id) on delete set null,
  se_hizo text not null check (se_hizo in ('si', 'empresa_no_llego', 'no_fui')),
  -- Si no se hizo, lo demás no aplica.
  como_se_acordo boolean,
  como_se_anuncio text check (como_se_anuncio in ('si', 'cambio_algo', 'no')),
  con_respeto text check (con_respeto in ('si', 'mas_o_menos', 'no')),
  pidieron_dinero boolean,
  se_sintio_seguro boolean,
  contestada_en timestamptz not null default now(),
  -- La de los 15 días.
  le_respondieron boolean,
  le_respondieron_en timestamptz,
  constraint encuesta_completa check (
    num_nonnulls(como_se_acordo, como_se_anuncio, con_respeto, pidieron_dinero, se_sintio_seguro)
      = case when se_hizo = 'si' then 5 else 0 end
  ),
  constraint encuesta_ultima check (
    num_nonnulls(le_respondieron, le_respondieron_en) in (0, 2) and (se_hizo = 'si' or le_respondieron is null)
  )
);
comment on table public.encuestas_entrevista is
  'Parte A. Lo que el candidato contestó después de su entrevista (RF-101). La empresa nunca ve quién contestó qué.';
create index encuestas_entrevista_empresa on public.encuestas_entrevista (organizacion_id, contestada_en);
create index encuestas_entrevista_entrevista on public.encuestas_entrevista (entrevista_id);

-- Sin permisos directos: se contesta y se lee con las funciones de abajo.
alter table public.encuestas_entrevista enable row level security;
revoke all on public.encuestas_entrevista from public, anon, authenticated, service_role;

-- La última entrevista que ya le tocó a esa persona en ese proceso. Cuenta la confirmada, aunque la
-- empresa haya anotado que no llegó: su versión también importa. No cuenta la que nunca se confirmó, la
-- cancelada ni la que quedó en pausa por seguridad, porque se le dijo que no fuera.
create function privado.entrevista_por_evaluar(p_postulacion_id uuid)
returns table (entrevista_id uuid, inicia_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.inicia_en
    from public.entrevistas e
   where e.postulacion_id = p_postulacion_id
     and e.estado in ('confirmada', 'realizada', 'no_se_presento')
     and e.inicia_en <= now()
     and not exists (select 1 from public.entrevista_pausas z where z.entrevista_id = e.id)
   order by e.inicia_en desc, e.id
   limit 1
$$;

-- Qué le falta contestar a quien tiene la sesión: 'entrevista' (las seis) o 'respuesta' (la de los 15
-- días). Con p_postulacion_id, solo la de ese proceso.
create function public.mis_encuestas(p_postulacion_id uuid default null)
returns table (postulacion_id uuid, vacante_id uuid, titulo text, empresa text, inicia_en timestamptz, cual text)
language sql
stable
security definer
set search_path = ''
as $$
  with dias as (
    select privado.ajuste_numero('encuesta.dias_primera', 1) as primera,
           privado.ajuste_numero('encuesta.dias_ultima', 15) as ultima,
           privado.ajuste_numero('encuesta.dias_para_contestar', 30) as abierta
  )
  select p.id, p.vacante_id, v.titulo, o.nombre_comercial, x.inicia_en,
         case when q.postulacion_id is null then 'entrevista' else 'respuesta' end
    from public.postulaciones p
   cross join dias d
   cross join lateral privado.entrevista_por_evaluar(p.id) x
   cross join lateral (select extract(epoch from now() - x.inicia_en) / 86400 as pasaron) t
    join public.vacantes v on v.id = p.vacante_id
    join public.organizaciones o on o.id = p.organizacion_id
    left join public.encuestas_entrevista q on q.postulacion_id = p.id
   where p.candidato_id = auth.uid() and privado.rol_actual() = 'candidato'
     and (p_postulacion_id is null or p.id = p_postulacion_id)
     and d.primera > 0
     and case when q.postulacion_id is null
              then t.pasaron >= d.primera and t.pasaron < d.primera + d.abierta
              else q.se_hizo = 'si' and q.le_respondieron is null
                   and t.pasaron >= d.ultima and t.pasaron < d.ultima + d.abierta end
   order by x.inicia_en desc, p.id
$$;

---------------------------------------------------------------------------------------------------
-- 2. Contestar
---------------------------------------------------------------------------------------------------
-- Motivos para la cola de reportes de C. Inactivos: nadie los elige en "Reportar vacante"; solo los usa la
-- encuesta. El texto no dice que salió de una encuesta, porque a la empresa se le enseña el motivo de los
-- reportes que proceden y sabría quién contestó.
insert into public.reporte_motivos (tipo, orden, clave, nivel, pide_postulacion, activo, texto) values
  ('vacante', 90, 'encuesta_dinero', 'peligro', true, false, 'Me pidieron dinero o quedarse con mis documentos'),
  ('vacante', 91, 'encuesta_inseguridad', 'peligro', true, false, 'No sentí seguridad en la entrevista'),
  ('vacante', 92, 'encuesta_otro_lugar', 'otro', true, false, 'La entrevista no fue en el lugar o por el medio acordado');

-- Un solo reporte por encuesta, con el motivo más grave; en lo que se cuenta van todos. Regresa si hubo.
create function privado.reportar_por_encuesta(p_postulacion_id uuid, p_otro_lugar boolean, p_dinero boolean, p_inseguridad boolean, p_fecha date)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  claves text[] := array_remove(array[case when p_dinero then 'encuesta_dinero' end,
    case when p_inseguridad then 'encuesta_inseguridad' end, case when p_otro_lugar then 'encuesta_otro_lugar' end], null);
  m public.reporte_motivos%rowtype;
  cuenta text;
  nuevo uuid;
begin
  if cardinality(claves) = 0 then return false; end if;
  select x.* into m from public.reporte_motivos x where x.clave = claves[1];
  select 'En la encuesta de mi entrevista contesté: ' || string_agg(x.texto, '. ' order by x.orden) || '.' into cuenta
    from public.reporte_motivos x where x.clave = any (claves);

  insert into public.reportes (tipo, motivo, nivel, reporta_id, organizacion_id, sucursal_id, vacante_id, relato, ocurrio_en)
  select 'vacante', m.clave, m.nivel, p.candidato_id, v.organizacion_id, v.sucursal_id, v.id, cuenta, p_fecha
    from public.postulaciones p join public.vacantes v on v.id = p.vacante_id
   where p.id = p_postulacion_id
  on conflict do nothing
  returning id into nuevo;
  if nuevo is null then
    -- Ya tenía uno abierto sobre esa vacante: se le suma, y si esto es más grave sube de nivel.
    update public.reportes r
       set relato = left(concat_ws(E'\n\n', r.relato, cuenta), 1500),
           nivel = case when m.nivel = 'peligro' then 'peligro' else r.nivel end
      from public.postulaciones p
     where p.id = p_postulacion_id and r.reporta_id = p.candidato_id and r.vacante_id = p.vacante_id
       and r.tipo = 'vacante' and r.estado = 'abierto';
  else
    perform privado.registrar_auditoria('reporte.crear', 'reporte', nuevo::text, jsonb_build_object('motivo', m.texto));
  end if;
  return true;
end;
$$;

-- Las seis preguntas. Regresa si algo de lo que contestó le llegó al administrador.
-- Errores (código / pista):
--   42501 / sin_permiso     no es candidato
--   23514 / no_disponible   no es suya, todavía no toca, ya se cerró o ya contestó
--   23514 / incompleta      falta una respuesta, o sobra porque la entrevista no se hizo
create function public.contestar_encuesta(
  p_postulacion_id uuid, p_se_hizo text, p_como_se_acordo boolean default null, p_como_se_anuncio text default null,
  p_con_respeto text default null, p_pidieron_dinero boolean default null, p_se_sintio_seguro boolean default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
begin
  if auth.uid() is null or privado.rol_actual() is distinct from 'candidato' then
    raise exception 'Solo contesta un candidato' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  -- Dos toques a la vez se forman aquí.
  perform 1 from public.postulaciones p where p.id = p_postulacion_id and p.candidato_id = auth.uid() for update;
  if not found or not exists (select 1 from public.mis_encuestas(p_postulacion_id) q where q.cual = 'entrevista') then
    raise exception 'Esta encuesta no está disponible' using errcode = 'check_violation', hint = 'no_disponible';
  end if;
  if p_se_hizo is null
     or num_nonnulls(p_como_se_acordo, p_como_se_anuncio, p_con_respeto, p_pidieron_dinero, p_se_sintio_seguro)
        <> (case when p_se_hizo = 'si' then 5 else 0 end) then
    raise exception 'Faltan respuestas' using errcode = 'check_violation', hint = 'incompleta';
  end if;

  select * into e from privado.entrevista_por_evaluar(p_postulacion_id);
  insert into public.encuestas_entrevista (
    postulacion_id, organizacion_id, entrevista_id, se_hizo, como_se_acordo, como_se_anuncio, con_respeto,
    pidieron_dinero, se_sintio_seguro
  )
  select p.id, p.organizacion_id, e.entrevista_id, p_se_hizo, p_como_se_acordo, p_como_se_anuncio, p_con_respeto,
         p_pidieron_dinero, p_se_sintio_seguro
    from public.postulaciones p where p.id = p_postulacion_id;

  return privado.reportar_por_encuesta(p_postulacion_id, coalesce(not p_como_se_acordo, false),
    coalesce(p_pidieron_dinero, false), coalesce(not p_se_sintio_seguro, false),
    (e.inicia_en at time zone 'America/Mexico_City')::date);
end;
$$;

-- "¿Te dieron una respuesta?", a los 15 días. Los mismos errores.
create function public.contestar_si_respondieron(p_postulacion_id uuid, p_respondieron boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or privado.rol_actual() is distinct from 'candidato' then
    raise exception 'Solo contesta un candidato' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if p_respondieron is null then
    raise exception 'Falta la respuesta' using errcode = 'check_violation', hint = 'incompleta';
  end if;
  if not exists (select 1 from public.mis_encuestas(p_postulacion_id) q where q.cual = 'respuesta') then
    raise exception 'Esta pregunta no está disponible' using errcode = 'check_violation', hint = 'no_disponible';
  end if;
  update public.encuestas_entrevista
     set le_respondieron = p_respondieron, le_respondieron_en = now()
   where postulacion_id = p_postulacion_id and le_respondieron is null;
end;
$$;

---------------------------------------------------------------------------------------------------
-- 3. Lo que ve Luis
---------------------------------------------------------------------------------------------------
-- Por empresa, de los últimos 12 meses. Solo cantidades: quién contestó no sale en ningún lado.
create function privado.resultados_de_encuesta()
returns table (
  organizacion_id uuid, empresa text, respuestas integer, empresa_no_llego integer, no_fueron integer,
  se_hicieron integer, como_se_acordo integer, como_se_anuncio integer, cambio_algo integer, con_respeto integer,
  mas_o_menos_respeto integer, pidieron_dinero integer, sintieron_seguridad integer,
  contestaron_ultima integer, les_respondieron integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.organizacion_id, o.nombre_comercial, count(*)::integer,
         (count(*) filter (where q.se_hizo = 'empresa_no_llego'))::integer,
         (count(*) filter (where q.se_hizo = 'no_fui'))::integer,
         (count(*) filter (where q.se_hizo = 'si'))::integer,
         (count(*) filter (where q.como_se_acordo))::integer,
         (count(*) filter (where q.como_se_anuncio = 'si'))::integer,
         (count(*) filter (where q.como_se_anuncio = 'cambio_algo'))::integer,
         (count(*) filter (where q.con_respeto = 'si'))::integer,
         (count(*) filter (where q.con_respeto = 'mas_o_menos'))::integer,
         (count(*) filter (where q.pidieron_dinero))::integer,
         (count(*) filter (where q.se_sintio_seguro))::integer,
         count(q.le_respondieron)::integer,
         (count(*) filter (where q.le_respondieron))::integer
    from public.encuestas_entrevista q
    join public.organizaciones o on o.id = q.organizacion_id
   where q.contestada_en > now() - interval '12 months'
   group by q.organizacion_id, o.nombre_comercial
   order by count(*) desc, o.nombre_comercial, q.organizacion_id
$$;

create function public.ver_resultados_de_encuesta()
returns table (
  organizacion_id uuid, empresa text, respuestas integer, empresa_no_llego integer, no_fueron integer,
  se_hicieron integer, como_se_acordo integer, como_se_anuncio integer, cambio_algo integer, con_respeto integer,
  mas_o_menos_respeto integer, pidieron_dinero integer, sintieron_seguridad integer,
  contestaron_ultima integer, les_respondieron integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query select * from privado.resultados_de_encuesta();
end;
$$;

revoke all on function
  privado.entrevista_por_evaluar(uuid), privado.reportar_por_encuesta(uuid, boolean, boolean, boolean, date),
  privado.resultados_de_encuesta(), public.mis_encuestas(uuid),
  public.contestar_encuesta(uuid, text, boolean, text, text, boolean, boolean),
  public.contestar_si_respondieron(uuid, boolean), public.ver_resultados_de_encuesta()
  from public, anon, authenticated, service_role;
grant execute on function
  public.mis_encuestas(uuid), public.contestar_encuesta(uuid, text, boolean, text, text, boolean, boolean),
  public.contestar_si_respondieron(uuid, boolean), public.ver_resultados_de_encuesta()
  to authenticated;
