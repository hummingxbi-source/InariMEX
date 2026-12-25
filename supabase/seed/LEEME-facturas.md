# Facturas de prueba (Parte B)

Van en `supabase/seed/facturas/<id de la organización>/<id de la solicitud>.pdf` y `.xml`.
Supabase sube **todo** lo que haya en esa carpeta al bucket privado `facturas` con
`pnpm exec supabase start` y `pnpm exec supabase db reset`. `42_facturas.sql` crea las solicitudes
y pone `uso_cfdi`.

Son **archivos de ejemplo inventados** (CONTRIBUTING 7.7): el PDF y el XML no son un CFDI real ni de
una empresa real, solo sirven para probar la descarga en `/empresa/pagos`.

En producción la empresa no sube nada: la solicitud se crea sola al pagar (C) y Luis sube el PDF y
el XML desde su panel (EMPRESA-CIERRE 5.3).
