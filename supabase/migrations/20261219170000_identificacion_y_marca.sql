-- Parte B · Fase 1: identificación de quien registra (RF-96), marca de una sucursal suelta (RF-110) y
-- qué se exige para enviar a revisión. Ver docs/SEGURIDAD-EMPRESAS.md (sección 2) y D-067.

---------------------------------------------------------------------------------------------------
-- Marca: "Mi sucursal es parte de Hospital Jardín, sede Neza". Solo sirve para encontrarla cuando
-- llegue quien administra toda la marca; no crea la organización (EMPRESA-REGISTRO, camino 1).
---------------------------------------------------------------------------------------------------
alter table public.organizaciones
  add column marca text check (char_length(btrim(marca)) between 2 and 120),
  add column sede text check (char_length(btrim(sede)) between 2 and 60);
grant insert (marca, sede) on public.organizaciones to authenticated;
grant update (marca, sede) on public.organizaciones to authenticated;

---------------------------------------------------------------------------------------------------
-- Identificación (INE) por los dos lados, solo si el correo no es de la empresa.
-- Rutas fijas: `<organizacion_id>/frente` y `<organizacion_id>/reverso`.
--   * Dueño: la sube o cambia mientras nadie la revisa.
--   * Administrador con segundo factor: la lee, y la borra en cuanto resuelve.
--   * Nadie más. En ninguna tabla se guarda la imagen ni sus datos: solo el resultado.
---------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'identificaciones', 'identificaciones', false, 10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function privado.identificacion_propia(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    privado.mi_rol_en_organizacion() = 'dueno'
    and p_ruta in (
      privado.mi_organizacion()::text || '/frente', privado.mi_organizacion()::text || '/reverso'
    ),
    false
  )
$$;

create function privado.identificacion_editable(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.identificacion_propia(p_ruta) and exists (
    select 1 from public.organizaciones o
     where o.id = privado.mi_organizacion()
       and o.estado_verificacion in ('sin_datos', 'correccion_pedida', 'rechazada')
       and o.estado_seguridad = 'normal'
  )
$$;

create function privado.identificacion_por_borrar(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.es_admin() and exists (
    select 1 from public.organizaciones o
     where p_ruta in (o.id::text || '/frente', o.id::text || '/reverso')
       and o.estado_verificacion in ('verificada', 'rechazada')
  )
$$;

create policy "identificaciones: el dueño lee la suya"
on storage.objects for select to authenticated
using (bucket_id = 'identificaciones' and privado.identificacion_propia(name));
create policy "identificaciones: el dueño sube la suya"
on storage.objects for insert to authenticated
with check (bucket_id = 'identificaciones' and privado.identificacion_editable(name));
create policy "identificaciones: el dueño reemplaza la suya"
on storage.objects for update to authenticated
using (bucket_id = 'identificaciones' and privado.identificacion_editable(name))
with check (bucket_id = 'identificaciones' and privado.identificacion_editable(name));
create policy "identificaciones: admin lee todas"
on storage.objects for select to authenticated
using (bucket_id = 'identificaciones' and (select privado.es_admin()));
create policy "identificaciones: admin borra al resolver"
on storage.objects for delete to authenticated
using (bucket_id = 'identificaciones' and privado.identificacion_por_borrar(name));

---------------------------------------------------------------------------------------------------
-- ¿Hace falta identificación? El correo sale de Auth (ya confirmado), no de lo que mande la app.
-- Un dominio propio no prueba por sí solo que sea el de la empresa: eso lo compara Luis.
---------------------------------------------------------------------------------------------------
create function privado.correo_generico(p_correo text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select split_part(lower(coalesce(p_correo, '')), '@', 2)
    ~ '^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|aol|gmx|protonmail|proton|zoho|mail|tutanota|prodigy|terra)\.([a-z]{2,4}|com\.[a-z]{2}|net\.[a-z]{2}|co\.[a-z]{2})$'
$$;

create function public.necesita_identificacion()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select privado.correo_generico(u.email) from auth.users u where u.id = auth.uid()), true)
$$;

---------------------------------------------------------------------------------------------------
-- enviar_a_verificacion: igual que en 20261219130000, y además exige la identificación cuando el
-- correo es genérico y deja anotado con qué se comprobó a la persona.
-- Pistas: sin_permiso · transicion_invalida · falta_rfc · falta_domicilio · falta_identificacion ·
--         espera_para_reintentar
---------------------------------------------------------------------------------------------------
create or replace function public.enviar_a_verificacion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mia uuid := privado.exigir_dueno();
  actual text;
  rechazada_en timestamptz;
  con_ine boolean := public.necesita_identificacion();
begin
  select e.estado_verificacion into actual from public.organizaciones e where e.id = mia for update;
  if actual not in ('sin_datos', 'correccion_pedida', 'rechazada') then
    raise exception 'La empresa ya está en revisión o verificada'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  if actual = 'rechazada' then
    select max(v.creado_en) into rechazada_en
      from public.verificaciones v
     where v.organizacion_id = mia and v.tipo = 'resolucion' and v.resultado = 'rechazada'
       and v.sucursal_id is null and v.rfc_id is null;
    if rechazada_en > now() - privado.ajuste_numero('verificacion.dias_para_reintentar', 30) * interval '1 day' then
      raise exception 'Todavía no puedes volver a solicitar'
        using errcode = 'check_violation', hint = 'espera_para_reintentar';
    end if;
  end if;

  if not exists (
    select 1 from public.organizacion_rfc r
     where r.organizacion_id = mia and r.estado <> 'rechazado' and r.constancia_path is not null
  ) then
    raise exception 'Falta el RFC con su constancia' using errcode = 'check_violation', hint = 'falta_rfc';
  end if;
  if exists (
    select 1 from public.sucursales s
     where s.organizacion_id = mia and s.estado = 'activa'
       and (s.domicilio is null or s.municipio is null or s.cp is null)
  ) then
    raise exception 'Falta el domicilio de una sucursal'
      using errcode = 'check_violation', hint = 'falta_domicilio';
  end if;
  if con_ine and (
    select count(*) from storage.objects o
     where o.bucket_id = 'identificaciones' and o.name in (mia::text || '/frente', mia::text || '/reverso')
  ) < 2 then
    raise exception 'Falta la identificación de quien registra'
      using errcode = 'check_violation', hint = 'falta_identificacion';
  end if;

  update public.sucursales set estado_verificacion = 'pendiente'
   where organizacion_id = mia and estado_verificacion = 'rechazada';
  update public.organizaciones set estado_verificacion = 'en_revision' where id = mia;
  -- La nota del correo es su dominio, para que Luis lo compare con el sitio de la empresa.
  insert into public.verificaciones (organizacion_id, tipo, resultado, nota) values
    (mia, case when con_ine then 'ine' else 'correo_empresa' end, 'enviada',
     case when con_ine then null
          else (select split_part(lower(u.email), '@', 2) from auth.users u where u.id = auth.uid()) end),
    (mia, 'resolucion', 'enviada', null);
end;
$$;

revoke all on function
  privado.identificacion_propia(text), privado.identificacion_editable(text),
  privado.identificacion_por_borrar(text), privado.correo_generico(text)
  from public, anon, authenticated;
grant execute on function
  privado.identificacion_propia(text), privado.identificacion_editable(text),
  privado.identificacion_por_borrar(text)
  to authenticated;
revoke all on function public.necesita_identificacion() from public, anon, authenticated, service_role;
grant execute on function public.necesita_identificacion() to authenticated;
