# Fotos de candidatos de prueba (Parte A)

Caras **generadas con IA**: no son personas reales (CONTRIBUTING 7.7). Cada carpeta es el id de un
candidato de `supabase/seed/10_candidato.sql` y trae `foto.webp` de 600 × 600.

Se suben al bucket local con:

```
pnpm exec supabase seed buckets
```

Para agregar una: genera la cara, recórtala cuadrada, guárdala como `<id>/foto.webp` y pon
`foto_path = '<id>/foto.webp'` a ese candidato en `10_candidato.sql`.
