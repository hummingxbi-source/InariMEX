-- Parte B · Fase 3 (RF-50, RF-51): catálogo de planes y prueba gratis. Quién la activa, una sola vez,
-- y solo sobre una empresa verificada sin plan.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- Una empresa verificada, recién creada y sin plan, con su dueña.
select pruebas.crear_usuario('fase3-duena3@pgtap.test', 'empresa') as duena3 \gset
\set org3 '''f0000000-0000-4000-8000-000000000003'''
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
values (:org3, 'Clínica Verde Pgtap', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.miembros (organizacion_id, perfil_id, rol, celular)
values (:org3, :'duena3', 'dueno', '5500000009');

-- El catálogo activo se lee con sesión.
select pruebas.entrar_como(:'duena3', 'empresa');
select is(
  (select count(*)::int from public.planes where activo),
  3,
  'el catálogo tiene los 3 planes activos de ejemplo'
);

-- La dueña de una empresa verificada sin plan activa la prueba: queda ~14 días adelante.
select ok(
  (select public.activar_prueba_gratis('pro')) > now() + interval '13 days',
  'la dueña activa la prueba de 14 días'
);
select is(
  (select estado from public.organizacion_plan where organizacion_id = :org3),
  'prueba',
  'el plan queda en prueba'
);
-- Una segunda vez ya no se puede: la prueba es una por organización.
select is(
  pruebas.pista($$ select public.activar_prueba_gratis('pro') $$),
  'prueba_usada',
  'la prueba no se activa dos veces'
);
select pruebas.salir();

-- El reclutador (no es dueño) no activa la prueba de su organización.
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(
  pruebas.pista($$ select public.activar_prueba_gratis('pro') $$),
  'sin_permiso',
  'solo el dueño activa la prueba'
);
select pruebas.salir();

-- La dueña de una empresa que ya tiene plan activo no "re-prueba" (transición inválida).
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  pruebas.pista($$ select public.activar_prueba_gratis('pro') $$),
  'transicion_invalida',
  'con un plan en curso ya no se activa la prueba'
);
-- Un plan que no existe o no ofrece prueba se rechaza antes.
select is(
  pruebas.pista($$ select public.activar_prueba_gratis('inexistente') $$),
  'plan_no_disponible',
  'un plan inexistente no se puede probar'
);
select pruebas.salir();

-- mi_plan muestra el estado a la dueña.
select pruebas.entrar_como(:'duena3', 'empresa');
select is(
  (select estado from public.mi_plan()),
  'prueba',
  'mi_plan refleja la prueba activa'
);
select is(
  (select plan_nombre from public.mi_plan()),
  'Pro',
  'mi_plan trae el nombre del plan elegido'
);
select pruebas.salir();

select * from finish();
rollback;
