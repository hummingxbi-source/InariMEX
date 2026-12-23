-- Parte B · Fase 2 (RF-21, RF-22): renovar 30 días y cerrar marcando la cobertura.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- RF-21: la dueña renueva una vacante publicada; la vigencia queda ~30 días adelante.
select pruebas.entrar_como(:'duena', 'empresa');
select ok(
  (select public.renovar_vacante(:v_neza)) > now() + interval '29 days',
  'la dueña renueva la vacante por ~30 días'
);
select pruebas.salir();

-- El reclutador (de otra sucursal) no renueva una vacante que no atiende.
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(
  pruebas.pista($$ select public.renovar_vacante('f2000000-0000-4000-8000-000000000001') $$),
  'sin_permiso',
  'el reclutador no renueva una vacante de otra sucursal'
);
select pruebas.salir();

-- Una empresa ajena tampoco.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  pruebas.pista($$ select public.renovar_vacante('f2000000-0000-4000-8000-000000000001') $$),
  'sin_permiso',
  'una empresa ajena no renueva la vacante'
);
select pruebas.salir();

-- RF-22: al cerrar, la dueña guarda si se cubrió dentro de InariMex.
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  pruebas.pista($$ update public.vacantes set estado = 'cerrada', cubierta_en_inarimex = true
    where id = 'f2000000-0000-4000-8000-000000000001' $$),
  'bien',
  'la dueña cierra la vacante marcando la cobertura'
);
select is(
  (select cubierta_en_inarimex from public.vacantes where id = :v_neza),
  true,
  'la cobertura queda guardada'
);
select pruebas.salir();

select * from finish();
rollback;
