# Logos de empresas de prueba (Parte B)

Van en `supabase/seed/logos-empresas/<id de la empresa>/logo.webp` (256 × 256). **En esa carpeta
solo puede haber imágenes**: Supabase sube todo lo que contiene al bucket `logos-empresas`.

Son **generados con IA** (Gemini, 11 dic 2026): no son marcas reales (CONTRIBUTING 7.7). Se suben
solos con `pnpm exec supabase start` y `pnpm exec supabase db reset`, y
`21_logos_y_mas_vacantes.sql` pone `logo_path` a cada empresa.
