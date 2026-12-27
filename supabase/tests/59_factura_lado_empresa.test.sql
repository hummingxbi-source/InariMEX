-- Parte B · Fase 4 (EMPRESA-CIERRE 5.3): la factura del lado de la empresa. Lo que se cuida: solo
-- el dueño elige el uso de CFDI y solo lee sus facturas; otra empresa no las ve. La solicitud la
-- crea C al pagar; aquí se simula un renglón para probar la lectura.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(7);

-- La organización tiene un RFC verificado (lo captura el registro; aquí se siembra). El id sale de
-- la base como un UUID "pelón" para pasarlo bien por format(%L) más abajo.
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado, verificado_en)
values (:org, 'ABC101010AB1', 'Hospital Jardín SA de CV', '57000', 'verificado', now())
returning id as rfc1 \gset

-- Una factura lista, como la dejaría Luis desde su panel.
insert into public.solicitudes_factura (organizacion_id, rfc_id, pago_id, subtotal_centavos, iva_centavos, estado, pdf_path, xml_path, lista_en)
values (:org, :'rfc1', gen_random_uuid(), 99900, 15984, 'lista',
        'f0000000-0000-4000-8000-000000000001/factura.pdf',
        'f0000000-0000-4000-8000-000000000001/factura.xml', now());

-- El dueño elige su uso de CFDI y lo ve reflejado.
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  pruebas.pista(format($$ select public.fijar_uso_cfdi(%L, 'G03') $$, :'rfc1')),
  'bien',
  'el dueño elige el uso de CFDI de su RFC verificado'
);
select is(
  (select uso_cfdi from public.datos_de_factura()),
  'G03',
  'datos_de_factura devuelve el uso elegido'
);
-- Un uso fuera del catálogo se rechaza.
select is(
  pruebas.pista(format($$ select public.fijar_uso_cfdi(%L, 'ZZ9') $$, :'rfc1')),
  'uso_invalido',
  'rechaza un uso de CFDI que no está en el catálogo'
);
-- El dueño ve su factura.
select is(
  (select count(*)::int from public.solicitudes_factura where organizacion_id = :org),
  1,
  'el dueño ve la factura de su organización'
);
select pruebas.salir();

-- La encargada no puede elegir el uso de CFDI (es del dueño).
select pruebas.entrar_como(:'encargada', 'empresa');
select is(
  pruebas.pista(format($$ select public.fijar_uso_cfdi(%L, 'G01') $$, :'rfc1')),
  'sin_permiso',
  'una encargada no elige el uso de CFDI'
);
-- Y tampoco lee la factura (la política es solo del dueño).
select is(
  (select count(*)::int from public.solicitudes_factura where organizacion_id = :org),
  0,
  'una encargada no ve las facturas de la empresa'
);
select pruebas.salir();

-- Otra empresa no ve la factura.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  (select count(*)::int from public.solicitudes_factura where organizacion_id = :org),
  0,
  'otra empresa no ve las facturas ajenas'
);
select pruebas.salir();

select * from finish();
rollback;
