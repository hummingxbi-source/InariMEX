-- Parte A · foto del CV (RF-11, RN-04).
--
-- La foto llega ya recortada y comprimida desde el celular (600 × 600, WebP o JPEG si el
-- navegador no sabe hacer WebP) y el Worker la vuelve a revisar antes de guardarla.
-- Se guarda en un bucket PRIVADO: el navegador nunca la pide a Supabase; la sirve el Worker
-- (ARQUITECTURA 1, "una sola puerta").
--
-- Cada candidato solo puede escribir, leer y borrar dentro de su carpeta: `<su id>/foto.webp`.
-- PENDIENTE (C): re-codificar en el servidor para quitar metadatos (ARQUITECTURA 9.4). Hoy el
-- navegador re-dibuja la imagen en un canvas, lo que ya quita la ubicación GPS de la foto original.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-candidatos', 'fotos-candidatos', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Ruta válida de la foto de un candidato.
create function privado.ruta_foto_valida(p_candidato_id uuid, p_ruta text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_ruta in (p_candidato_id::text || '/foto.webp', p_candidato_id::text || '/foto.jpg')
$$;

create policy "fotos-candidatos: el dueño lee la suya"
on storage.objects for select to authenticated
using (
  bucket_id = 'fotos-candidatos'
  and (select privado.es_candidato_dueno(auth.uid()))
  and privado.ruta_foto_valida(auth.uid(), name)
);

create policy "fotos-candidatos: el dueño sube la suya"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'fotos-candidatos'
  and (select privado.es_candidato_dueno(auth.uid()))
  and privado.ruta_foto_valida(auth.uid(), name)
);

create policy "fotos-candidatos: el dueño reemplaza la suya"
on storage.objects for update to authenticated
using (
  bucket_id = 'fotos-candidatos'
  and (select privado.es_candidato_dueno(auth.uid()))
  and privado.ruta_foto_valida(auth.uid(), name)
)
with check (
  bucket_id = 'fotos-candidatos'
  and (select privado.es_candidato_dueno(auth.uid()))
  and privado.ruta_foto_valida(auth.uid(), name)
);

create policy "fotos-candidatos: el dueño borra la suya"
on storage.objects for delete to authenticated
using (
  bucket_id = 'fotos-candidatos'
  and (select privado.es_candidato_dueno(auth.uid()))
  and privado.ruta_foto_valida(auth.uid(), name)
);

create policy "fotos-candidatos: admin lee todas"
on storage.objects for select to authenticated
using (bucket_id = 'fotos-candidatos' and (select privado.es_admin()));

-- foto_path ahora lo escribe el candidato (vía Worker), pero solo con su propia ruta o vacío.
alter table public.candidatos
  add constraint candidatos_foto_path_propia
  check (foto_path is null or privado.ruta_foto_valida(perfil_id, foto_path));

grant update (foto_path) on public.candidatos to authenticated;

revoke all on all functions in schema privado from public, anon, authenticated;
grant execute on function
  privado.rol_actual(), privado.es_admin(), privado.es_candidato_dueno(uuid),
  privado.arreglo_de_textos_valido(text[], int, int), privado.ruta_foto_valida(uuid, text)
  to authenticated, service_role;
