-- Parte B · Fase 2 (D-107): "Renovar 30 días" revive una vacante que la tarea diaria dejó en
-- 'vencida' (D-082). Antes de D-107, renovar solo aceptaba 'publicada' o 'pausada' y fallaba.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- La tarea diaria de las 7:00 deja la vacante en 'vencida' (aquí en contexto privilegiado, como
-- lo hace la llave de servicio).
update public.vacantes set estado = 'vencida', vence_en = now() - interval '1 day' where id = :v_neza;

-- La dueña la renueva: la función la acepta y devuelve una vigencia a futuro.
select pruebas.entrar_como(:'duena', 'empresa');
select ok(
  (select public.renovar_vacante(:v_neza)) > now() + interval '29 days',
  'renovar una vencida devuelve una vigencia a ~30 días'
);
select pruebas.salir();

-- Queda otra vez publicada y vigente.
select is(
  (select estado from public.vacantes where id = :v_neza),
  'publicada',
  'la vacante vencida vuelve a publicada'
);
select ok(
  (select vence_en from public.vacantes where id = :v_neza) > now(),
  'y su vigencia queda a futuro'
);

-- El reclutador de otra sucursal sigue sin poder renovarla.
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(
  pruebas.pista($$ select public.renovar_vacante('f2000000-0000-4000-8000-000000000001') $$),
  'sin_permiso',
  'el reclutador no renueva una vacante de otra sucursal'
);
select pruebas.salir();

select * from finish();
rollback;
