# Fotos de candidatos de prueba (Parte A)

Van en `supabase/seed/fotos-candidatos/`. **En esa carpeta solo puede haber imágenes**: Supabase sube todo lo que contiene al bucket, y el bucket rechaza cualquier otro tipo de archivo (por eso este archivo vive afuera).

Caras **generadas con IA**: no son personas reales (CONTRIBUTING 7.7). Cada carpeta es el id de un
candidato de `supabase/seed/10_candidato.sql` y trae `foto.webp` de 600 × 600.

Se suben solas al bucket local con `pnpm exec supabase start` y `pnpm exec supabase db reset`.
No uses `supabase seed buckets`: en local falla con "Direct IP access is not allowed" y no hace falta.

Para agregar una: genera la cara, recórtala cuadrada, guárdala como `<id>/foto.webp` y pon
`foto_path = '<id>/foto.webp'` a ese candidato en `10_candidato.sql`.
