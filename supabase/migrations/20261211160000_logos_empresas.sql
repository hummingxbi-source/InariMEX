-- Logo de la empresa (D-033). Parte B (la tabla) con el bucket de Storage (C revisa).
--
-- La empresa todavía no puede subir su logo desde la app (llegará con su perfil, RF-03); hoy
-- solo lo ponen los datos de prueba. Se guarda en un bucket PRIVADO: el navegador nunca lo pide a
-- Supabase; lo sirve el Worker (ARQUITECTURA 1, "una sola puerta").

alter table public.empresas
  add column logo_path text check (logo_path is null or logo_path = id::text || '/logo.webp');

comment on column public.empresas.logo_path is
  'Ruta del logo en el bucket logos-empresas: <id>/logo.webp. Null si no tiene.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos-empresas', 'logos-empresas', false, 524288, array['image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Cualquier persona con sesión ve los logos: son públicos como el nombre de la empresa.
-- Nadie los sube ni los borra con su token todavía (sin políticas de insert, update ni delete).
create policy "logos-empresas: con sesión se leen"
on storage.objects for select to authenticated
using (bucket_id = 'logos-empresas');
