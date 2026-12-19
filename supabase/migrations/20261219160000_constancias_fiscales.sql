-- Parte B · Fase 1: lugar privado para la Constancia de Situación Fiscal (RF-95).
-- Ver docs/EMPRESA-CIERRE.md (decisión 16 y sección 2) y D-065.
--
-- Cada RFC tiene un solo archivo, sin extensión: `<organizacion_id>/<rfc_id>`. Subir otro reemplaza
-- al anterior, así que no quedan copias sueltas. El navegador nunca lo pide a Supabase: lo sirve el
-- Worker (ARQUITECTURA 1).
--
-- Quién puede qué:
--   * Dueño: lee los de su organización. Sube o reemplaza solo mientras el RFC está pendiente y nadie
--     lo está revisando, para que Luis no apruebe un archivo distinto al que abrió.
--   * Administrador con segundo factor: lee todos. Borra solo el de una persona física ya revisada.
--   * Encargado, reclutador, candidato y otras empresas: nada.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'constancias-fiscales', 'constancias-fiscales', false, 10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function privado.constancia_propia(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.mi_rol_en_organizacion() = 'dueno' and exists (
    select 1 from public.organizacion_rfc r
     where r.organizacion_id = privado.mi_organizacion()
       and p_ruta = r.organizacion_id::text || '/' || r.id::text
  )
$$;

create function privado.constancia_editable(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.mi_rol_en_organizacion() = 'dueno' and exists (
    select 1
      from public.organizacion_rfc r
      join public.organizaciones o on o.id = r.organizacion_id
     where r.organizacion_id = privado.mi_organizacion()
       and p_ruta = r.organizacion_id::text || '/' || r.id::text
       and r.estado = 'pendiente'
       and o.estado_verificacion <> 'en_revision'
       and o.estado_seguridad = 'normal'
  )
$$;

-- La de una persona moral se conserva mientras la cuenta esté activa.
create function privado.constancia_por_borrar(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.es_admin() and exists (
    select 1 from public.organizacion_rfc r
     where p_ruta = r.organizacion_id::text || '/' || r.id::text
       and r.tipo_persona = 'fisica'
       and r.estado <> 'pendiente'
  )
$$;

create policy "constancias-fiscales: el dueño lee las suyas"
on storage.objects for select to authenticated
using (bucket_id = 'constancias-fiscales' and privado.constancia_propia(name));

create policy "constancias-fiscales: el dueño sube la suya"
on storage.objects for insert to authenticated
with check (bucket_id = 'constancias-fiscales' and privado.constancia_editable(name));

create policy "constancias-fiscales: el dueño reemplaza la suya"
on storage.objects for update to authenticated
using (bucket_id = 'constancias-fiscales' and privado.constancia_editable(name))
with check (bucket_id = 'constancias-fiscales' and privado.constancia_editable(name));

create policy "constancias-fiscales: admin lee todas"
on storage.objects for select to authenticated
using (bucket_id = 'constancias-fiscales' and (select privado.es_admin()));

create policy "constancias-fiscales: admin borra la de persona física ya revisada"
on storage.objects for delete to authenticated
using (bucket_id = 'constancias-fiscales' and privado.constancia_por_borrar(name));

---------------------------------------------------------------------------------------------------
-- constancia_borrada: el panel la llama después de borrar el archivo con la API de Storage (un
-- `delete` en SQL dejaría el archivo guardado). Quita la ruta y deja rastro en la bitácora.
---------------------------------------------------------------------------------------------------
create function public.constancia_borrada(p_rfc_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update public.organizacion_rfc set constancia_path = null
   where id = p_rfc_id and tipo_persona = 'fisica' and estado <> 'pendiente'
     and constancia_path is not null;
  if not found then
    raise exception 'Esa constancia no se puede borrar'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  perform privado.registrar_auditoria('constancia.borrar', 'rfc', p_rfc_id::text);
end;
$$;

revoke all on function
  privado.constancia_propia(text), privado.constancia_editable(text), privado.constancia_por_borrar(text)
  from public, anon, authenticated;
grant execute on function
  privado.constancia_propia(text), privado.constancia_editable(text), privado.constancia_por_borrar(text)
  to authenticated;
revoke all on function public.constancia_borrada(uuid) from public, anon, authenticated, service_role;
grant execute on function public.constancia_borrada(uuid) to authenticated;
