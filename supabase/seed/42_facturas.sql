-- Parte B · Fase 4 (EMPRESA-CIERRE 5.3): facturas de ejemplo para el Hospital Ficticio Jardín (su
-- RFC ya está verificado en 40_organizacion.sql). Una lista, con PDF y XML de ejemplo en el bucket
-- `facturas` (supabase/seed/facturas/<org>/…, se suben solos), y una pendiente. Los montos y el
-- pago son inventados; en producción la solicitud la crea C al pagar.

-- Uso de CFDI ya elegido (como lo haría el dueño una vez).
update public.organizacion_rfc
   set uso_cfdi = 'G03'
 where id = 'e3000000-0000-4000-8000-000000000011';

insert into public.solicitudes_factura
  (id, organizacion_id, rfc_id, pago_id, subtotal_centavos, iva_centavos, estado, pdf_path, xml_path, creado_en, lista_en)
values
  ('e4000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000011',
   'e3000000-0000-4000-8000-000000000011', 'e5000000-0000-4000-8000-000000000001',
   99900, 15984, 'lista',
   'e1000000-0000-4000-8000-000000000011/e4000000-0000-4000-8000-000000000001.pdf',
   'e1000000-0000-4000-8000-000000000011/e4000000-0000-4000-8000-000000000001.xml',
   now() - interval '10 days', now() - interval '8 days'),
  ('e4000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000011',
   'e3000000-0000-4000-8000-000000000011', 'e5000000-0000-4000-8000-000000000002',
   99900, 15984, 'pendiente', null, null,
   now() - interval '1 day', null);
