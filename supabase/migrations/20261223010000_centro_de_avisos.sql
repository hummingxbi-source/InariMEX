-- Parte C: centro de avisos dentro de la app (RF-61). Ver D-085.

-- Mismos tipos y datos que correo_outbox: el texto sale del mismo lugar que el correo.
create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfiles (id) on delete cascade,
  tipo text not null,
  datos jsonb not null check (jsonb_typeof(datos) = 'object'),
  -- De qué se trata: mientras no se lea, lo nuevo sobre lo mismo reemplaza a lo anterior.
  referencia text,
  creado_en timestamptz not null default now(),
  leido_en timestamptz
);
create index avisos_perfil on public.avisos (perfil_id, creado_en desc);
create index avisos_referencia on public.avisos (referencia) where leido_en is null;

comment on table public.avisos is
  'Parte C. Centro de avisos: cada quien lee los suyos y los marca como leídos. Los escriben los disparadores.';
alter table public.avisos enable row level security;
revoke all on public.avisos from public, anon, authenticated, service_role;
grant select (id, tipo, datos, creado_en, leido_en), update (leido_en) on public.avisos to authenticated;

create policy "avisos: cada quien ve los suyos" on public.avisos
  for select to authenticated using (perfil_id = (select auth.uid()));
create policy "avisos: cada quien marca los suyos" on public.avisos
  for update to authenticated
  using (perfil_id = (select auth.uid())) with check (perfil_id = (select auth.uid()));

-- Guarda uno y borra los de esa persona con más de 90 días.
create function privado.avisar_en_app(p_perfil_id uuid, p_tipo text, p_datos jsonb, p_referencia text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.avisos where perfil_id = p_perfil_id and creado_en < now() - interval '90 days';
  insert into public.avisos (perfil_id, tipo, datos, referencia)
  values (p_perfil_id, p_tipo, p_datos, p_referencia);
$$;

-- Cada correo esencial aparece también en la app. Los que se pueden apagar no pasan por aquí: apagar
-- el correo no apaga el aviso (los guarda avisar_postulacion). Un recordatorio (sale días después)
-- tampoco: el aviso original sigue ahí.
create function privado.copiar_correo_a_avisos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.avisar_en_app(new.perfil_id, new.tipo, new.datos, new.referencia);
  return null;
end;
$$;

create trigger copiar_a_avisos
  after insert on public.correo_outbox
  for each row
  when (new.perfil_id is not null and new.enviar_desde <= now()
        and new.tipo not in ('postulacion_movida', 'postulantes_nuevos'))
  execute function privado.copiar_correo_a_avisos();

-- Lo que ya no aplica (una solicitud respondida, un estado anterior) sale de los avisos sin leer.
create or replace function privado.cancelar_correos(p_referencia text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.correo_outbox set estado = 'cancelado', terminado_en = now()
   where referencia = p_referencia and estado = 'pendiente';
  delete from public.avisos where referencia = p_referencia and leido_en is null;
$$;

-- Un aviso por vacante: mientras no se lea, va sumando personas.
create function privado.sumar_postulante_en_app(p_perfil_id uuid, p_vacante_id uuid, p_titulo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ref text := 'postulantes:' || p_vacante_id;
begin
  -- Dos postulaciones a la vez no abren dos avisos.
  perform pg_advisory_xact_lock(hashtextextended('postulantes:' || p_perfil_id::text, 0));
  update public.avisos a
     set creado_en = now(),
         datos = jsonb_set(a.datos, '{vacantes,0,nuevos}', to_jsonb((a.datos #>> '{vacantes,0,nuevos}')::int + 1))
   where a.perfil_id = p_perfil_id and a.referencia = ref and a.leido_en is null;
  if not found then
    perform privado.avisar_en_app(p_perfil_id, 'postulantes_nuevos', jsonb_build_object('vacantes', jsonb_build_array(
      jsonb_build_object('id', p_vacante_id, 'titulo', p_titulo, 'nuevos', 1)
    )), ref);
  end if;
end;
$$;

-- Igual que en 20261222230000, y además guarda los avisos de la app sin mirar la preferencia del correo.
create or replace function privado.avisar_postulacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  quien uuid;
  datos jsonb;
  referencia text := 'postulacion:' || new.postulacion_id;
begin
  select po.candidato_id, v.id as vacante_id, v.titulo, v.municipio, v.sucursal_id, v.organizacion_id,
         o.nombre_comercial
    into p
    from public.postulaciones po
    join public.vacantes v on v.id = po.vacante_id
    join public.organizaciones o on o.id = v.organizacion_id
   where po.id = new.postulacion_id;
  datos := jsonb_build_object('id', new.postulacion_id, 'titulo', p.titulo, 'empresa', p.nombre_comercial);

  if new.a_estado = 'enviada' then
    perform privado.encolar_correo('postulacion_enviada', p.candidato_id, null,
      datos || jsonb_build_object('municipio', p.municipio));
    -- A quienes atienden la sucursal; si no hay nadie asignado, a los dueños. En orden, para que dos
    -- postulaciones a la vez no se esperen una a la otra.
    for quien in
      with asignados as (
        select ms.perfil_id from public.miembro_sucursales ms
         where ms.sucursal_id = p.sucursal_id and ms.organizacion_id = p.organizacion_id
      )
      select perfil_id from asignados
      union
      select m.perfil_id from public.miembros m
       where m.organizacion_id = p.organizacion_id and m.rol = 'dueno' and not exists (select 1 from asignados)
      order by 1
    loop
      perform privado.sumar_postulante(quien, p.vacante_id, p.titulo);
      perform privado.sumar_postulante_en_app(quien, p.vacante_id, p.titulo);
    end loop;

  -- NT-04: solo lo que le importa. "En revisión" no se avisa y no cancela nada.
  elsif new.a_estado <> 'en_revision' then
    -- Si la empresa la ve y la mueve enseguida, llega un solo correo con lo último.
    perform privado.cancelar_correos(referencia);
    if new.a_estado in ('vista', 'entrevista', 'descartado') then
      datos := datos || jsonb_build_object('estado', new.a_estado);
      perform privado.avisar_en_app(p.candidato_id, 'postulacion_movida', datos, referencia);
      if privado.frecuencia_de_avisos(p.candidato_id, 'postulaciones') <> 'nunca' then
        perform privado.encolar_correo('postulacion_movida', p.candidato_id, null,
          datos, referencia, now() + interval '10 minutes');
      end if;
    end if;
  end if;
  return null;
end;
$$;

-- Quien sale de una empresa deja de ver lo que era de ella.
create function privado.quitar_avisos_de_miembro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.avisos where perfil_id = old.perfil_id;
  return null;
end;
$$;
create trigger quitar_avisos after delete on public.miembros
  for each row execute function privado.quitar_avisos_de_miembro();

revoke all on function
  privado.avisar_en_app(uuid, text, jsonb, text), privado.copiar_correo_a_avisos(),
  privado.sumar_postulante_en_app(uuid, uuid, text), privado.quitar_avisos_de_miembro()
  from public, anon, authenticated, service_role;
