-- Parte B · Rediseño del registro (D-073). El municipio ya no se pide al crear la organización: sale
-- del domicilio de cada sucursal, que se captura en la etapa "Dónde contratas". Así no se pregunta
-- dos veces y una organización con varias sucursales no tiene un municipio que no significa nada.
--
-- Las organizaciones que ya lo tienen lo conservan. La primera sucursal se sigue creando con el
-- municipio de la organización cuando existe (privado.crear_primera_sucursal no cambia).

alter table public.organizaciones alter column municipio drop not null;

comment on column public.organizaciones.municipio is
  'Opcional desde D-073. El municipio que cuenta es el de cada sucursal (sucursales.municipio).';
