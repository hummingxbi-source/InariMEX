-- Parte A · privacidad del candidato (D-048, EMPRESA-SUCURSALES-Y-TALENTO 4, temas 15, 16 y 21; D-188).
--
--   1. Ocultar su CV a una empresa, con todas sus sucursales. Aquí se guarda a quién; que la base de
--      talentos lo respete va en 20261229150000, porque son funciones de B.
--   2. Cuántas empresas abrieron su CV en los últimos días, sin decir cuáles.
--   3. "¿Sigues buscando?" después de 60 días sin actividad. La tarea la programa C, junto con el correo:
--      mientras no exista, nadie recibe la pregunta y a nadie se le oculta el perfil.
--
-- Se cambian en `config`, sin programar:
--   busqueda.dias_para_preguntar (60)   días sin actividad para preguntar. 0 lo apaga
--   busqueda.dias_para_ocultar (0)      días sin respuesta para dejar de salir en la base de talentos.
--                                       Apagado hasta que la pregunta también llegue por correo: a quien
--                                       no abre la app no se le puede ocultar sin avisarle

---------------------------------------------------------------------------------------------------
-- 1. A quién no le quiere aparecer
---------------------------------------------------------------------------------------------------
create table public.candidato_empresas_ocultas (
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  organizacion_id uuid not null references public.organizaciones (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (candidato_id, organizacion_id)
);
comment on table public.candidato_empresas_ocultas is
  'Parte A. Empresas a las que el candidato no quiere aparecerles en la base de talentos. Ninguna empresa se entera.';
create index candidato_empresas_ocultas_empresa on public.candidato_empresas_ocultas (organizacion_id);

-- Sin permisos directos: se lee y se cambia con las funciones de abajo, que sacan a la persona de la sesión.
alter table public.candidato_empresas_ocultas enable row level security;
revoke all on public.candidato_empresas_ocultas from public, anon, authenticated, service_role;

create function privado.oculto_para(p_candidato_id uuid, p_organizacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.candidato_empresas_ocultas o
     where o.candidato_id = p_candidato_id and o.organizacion_id = p_organizacion_id
  )
$$;

-- Las que ya ocultó. Hace falta una función porque RLS solo le enseña empresas con vacantes publicadas.
create function public.mis_empresas_ocultas()
returns table (id uuid, nombre text, municipio text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.nombre_comercial, o.municipio
    from public.candidato_empresas_ocultas x
    join public.organizaciones o on o.id = x.organizacion_id
   where x.candidato_id = auth.uid() and privado.rol_actual() = 'candidato'
   order by x.creado_en desc, o.id
$$;

-- Busca por nombre o marca entre las empresas verificadas, tengan o no vacantes: su jefe puede no tener
-- ninguna. Solo las verificadas pueden usar la base de talentos. Hasta 10, sin las que ya ocultó.
create function public.buscar_empresas_para_ocultar(p_texto text)
returns table (id uuid, nombre text, municipio text)
language sql
stable
security definer
set search_path = ''
as $$
  with palabra as (select privado.normalizar(coalesce(p_texto, '')) as q)
  select o.id, o.nombre_comercial, o.municipio
    from public.organizaciones o, palabra
   where auth.uid() is not null and privado.rol_actual() = 'candidato'
     and char_length(palabra.q) >= 2
     and o.estado_verificacion = 'verificada'
     -- Todas las palabras, en cualquier orden: "hospital neza" encuentra "Hospital Jardín Neza".
     and not exists (
       select 1 from regexp_split_to_table(palabra.q, '\s+') as p (parte)
        where position(p.parte in privado.normalizar(o.nombre_comercial || ' ' || coalesce(o.marca, ''))) = 0
     )
     and not privado.oculto_para(auth.uid(), o.id)
   order by position(palabra.q in privado.normalizar(o.nombre_comercial)) = 1 desc, o.nombre_comercial, o.id
   limit 10
$$;

-- Errores (código / pista):
--   42501 / sin_permiso     no es candidato o todavía no tiene CV
--   P0002 / no_existe       esa empresa no existe o no está verificada
--   23514 / demasiadas      ya ocultó su CV a 30
create function public.ocultar_mi_cv_a(p_organizacion_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null or privado.rol_actual() is distinct from 'candidato' then
    raise exception 'Solo un candidato oculta su CV' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  -- Dos toques a la vez se forman aquí, para que el tope cuente bien.
  perform 1 from public.candidatos where perfil_id = yo for update;
  if not found then
    raise exception 'Todavía no tiene CV' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if not exists (
    select 1 from public.organizaciones o where o.id = p_organizacion_id and o.estado_verificacion = 'verificada'
  ) then
    raise exception 'No encontramos esa empresa' using errcode = 'no_data_found', hint = 'no_existe';
  end if;
  if not privado.oculto_para(yo, p_organizacion_id)
     and (select count(*) from public.candidato_empresas_ocultas o where o.candidato_id = yo) >= 30 then
    raise exception 'Ya ocultó su CV a 30 empresas' using errcode = 'check_violation', hint = 'demasiadas';
  end if;
  insert into public.candidato_empresas_ocultas (candidato_id, organizacion_id)
  values (yo, p_organizacion_id)
  on conflict do nothing;
end;
$$;

create function public.volver_a_mostrar_mi_cv_a(p_organizacion_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.candidato_empresas_ocultas
   where candidato_id = auth.uid() and organizacion_id = p_organizacion_id
     and privado.rol_actual() = 'candidato'
$$;

---------------------------------------------------------------------------------------------------
-- 2. Cuántas empresas abrieron su CV
---------------------------------------------------------------------------------------------------
-- Solo el número, de los últimos 7 días. Cuenta la empresa y no cada persona ni cada vez que lo abrieron.
create function public.empresas_que_vieron_mi_cv()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct vp.organizacion_id)::integer
    from public.vistas_perfil vp
   where vp.candidato_id = auth.uid() and privado.rol_actual() = 'candidato'
     and vp.creado_en > now() - interval '7 days'
$$;

---------------------------------------------------------------------------------------------------
-- 3. "¿Sigues buscando?"
---------------------------------------------------------------------------------------------------
create table public.candidato_sigue_buscando (
  candidato_id uuid primary key references public.candidatos (perfil_id) on delete cascade,
  preguntado_en timestamptz not null,
  -- Vacío mientras no contesta.
  respondido_en timestamptz,
  -- Cuándo dejó de salir en la base de talentos por no contestar.
  oculto_en timestamptz,
  constraint sigue_buscando_en_orden check (respondido_en is null or respondido_en >= preguntado_en)
);
comment on table public.candidato_sigue_buscando is
  'Parte A. La última vez que se le preguntó a un candidato si sigue buscando trabajo (D-048).';
alter table public.candidato_sigue_buscando enable row level security;
revoke all on public.candidato_sigue_buscando from public, anon, authenticated, service_role;

-- La última señal de vida: abrió la app, cambió su CV, se postuló o contestó la pregunta.
create function privado.ultima_actividad(p_candidato_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  -- greatest ignora los vacíos.
  select greatest(
    c.creado_en,
    c.actualizado_en,
    u.last_sign_in_at,
    (select max(greatest(s.created_at, s.refreshed_at at time zone 'utc')) from auth.sessions s where s.user_id = c.perfil_id),
    (select max(d.visto_en) from public.dispositivos d where d.perfil_id = c.perfil_id),
    (select max(p.creado_en) from public.postulaciones p where p.candidato_id = c.perfil_id),
    (select b.respondido_en from public.candidato_sigue_buscando b where b.candidato_id = c.perfil_id)
  )
    from public.candidatos c join auth.users u on u.id = c.perfil_id
   where c.perfil_id = p_candidato_id
$$;

-- Para una tarea diaria de C. Pregunta a quien lleva demasiado sin actividad y, si está prendido, deja
-- de enseñar en la base de talentos a quien no contestó. Regresa a quién le toca el correo de la pregunta.
-- Repetirla el mismo día no pregunta dos veces. Con más de `p_lote`, se llama otra vez hasta que salga vacía.
create function public.preguntar_si_siguen_buscando(p_ahora timestamptz default now(), p_lote integer default 200)
returns table (candidato_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  para_preguntar numeric := privado.ajuste_numero('busqueda.dias_para_preguntar', 60);
  para_ocultar numeric := privado.ajuste_numero('busqueda.dias_para_ocultar', 0);
begin
  perform pg_advisory_xact_lock(hashtextextended('preguntar_si_siguen_buscando', 0));

  -- No contestó ni ha vuelto a entrar: deja de salir en la base. Las empresas a las que se postuló lo
  -- siguen viendo (RN-05), y al contestar que sí vuelve a salir.
  if para_ocultar > 0 then
    with vencidos as (
      select b.candidato_id
        from public.candidato_sigue_buscando b
        join public.candidatos c on c.perfil_id = b.candidato_id and c.visible
       where b.respondido_en is null and b.oculto_en is null
         and b.preguntado_en <= p_ahora - para_ocultar * interval '1 day'
         and privado.ultima_actividad(b.candidato_id) <= b.preguntado_en
    ), ocultos as (
      update public.candidatos c set visible = false
        from vencidos v where c.perfil_id = v.candidato_id
      returning c.perfil_id
    )
    update public.candidato_sigue_buscando b set oculto_en = p_ahora
      from ocultos o where b.candidato_id = o.perfil_id;
  end if;

  if para_preguntar <= 0 then return; end if;
  return query
  insert into public.candidato_sigue_buscando as b (candidato_id, preguntado_en)
  select c.perfil_id, p_ahora
    from public.candidatos c
    join public.perfiles p on p.id = c.perfil_id and p.estado = 'activo'
    join auth.users u on u.id = c.perfil_id and u.email_confirmed_at is not null
    cross join lateral (select privado.ultima_actividad(c.perfil_id) as en) a
    left join public.candidato_sigue_buscando x on x.candidato_id = c.perfil_id
   where c.visible
     -- Sin el primer paso del CV no hay perfil que enseñar.
     and c.sector is not null
     -- Filtro barato primero: quien cambió su CV hace poco no pasa de aquí.
     and c.actualizado_en < p_ahora - para_preguntar * interval '1 day'
     and a.en < p_ahora - para_preguntar * interval '1 day'
     -- Una pregunta sin contestar no se repite, salvo que haya vuelto y se haya ido otra vez.
     and (x.candidato_id is null or x.respondido_en is not null or a.en > x.preguntado_en)
   order by c.perfil_id
   limit least(greatest(p_lote, 1), 1000)
  on conflict (candidato_id) do update
     set preguntado_en = excluded.preguntado_en, respondido_en = null, oculto_en = null
  returning b.candidato_id;
end;
$$;

-- Qué enseñarle al entrar: 'preguntar', 'oculto' (ya no sale en la base por no contestar) o vacío.
-- Si mientras tanto cambió a mano su visibilidad, eso ya es una respuesta.
create function public.pregunta_de_busqueda()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when b.oculto_en is null and c.visible then 'preguntar'
              when b.oculto_en is not null and not c.visible then 'oculto' end
    from public.candidato_sigue_buscando b
    join public.candidatos c on c.perfil_id = b.candidato_id
   where b.candidato_id = auth.uid() and b.respondido_en is null and privado.rol_actual() = 'candidato'
$$;

-- "Sí" lo deja (o lo regresa) en la base de talentos; "no" lo saca. Sin pregunta abierta no hace nada.
create function public.responder_si_busco(p_sigo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or privado.rol_actual() is distinct from 'candidato' or p_sigo is null then
    raise exception 'Solo contesta un candidato' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  update public.candidato_sigue_buscando
     set respondido_en = greatest(now(), preguntado_en), oculto_en = null
   where candidato_id = auth.uid() and respondido_en is null;
  if found then
    update public.candidatos set visible = p_sigo where perfil_id = auth.uid();
  end if;
end;
$$;

revoke all on function
  privado.oculto_para(uuid, uuid), privado.ultima_actividad(uuid),
  public.mis_empresas_ocultas(), public.buscar_empresas_para_ocultar(text), public.ocultar_mi_cv_a(uuid),
  public.volver_a_mostrar_mi_cv_a(uuid), public.empresas_que_vieron_mi_cv(),
  public.preguntar_si_siguen_buscando(timestamptz, integer), public.pregunta_de_busqueda(),
  public.responder_si_busco(boolean)
  from public, anon, authenticated, service_role;
grant execute on function
  public.mis_empresas_ocultas(), public.buscar_empresas_para_ocultar(text), public.ocultar_mi_cv_a(uuid),
  public.volver_a_mostrar_mi_cv_a(uuid), public.empresas_que_vieron_mi_cv(), public.pregunta_de_busqueda(),
  public.responder_si_busco(boolean)
  to authenticated;
grant execute on function public.preguntar_si_siguen_buscando(timestamptz, integer) to service_role;
