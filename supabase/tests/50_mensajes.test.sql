-- Parte B · Fase 3 (RF-115): mensajes por postulación. Quién escribe, el filtro de contacto, el
-- hilo cerrado y la RLS. Escenario de _organizacion.psql: Ana se postuló a Neza (p_ana).
-- Las variables UUID se pasan con format(... %L ...) porque psql no las interpola dentro de $$ … $$.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

-- El candidato de la postulación escribe en su hilo (persiste: pista solo revierte en error).
select pruebas.entrar_como(:'ana', 'candidato');
select is(
  pruebas.pista(format($$ select public.enviar_mensaje(%L, 'Hola, ¿sigue abierta la vacante?') $$, :'p_ana')),
  'bien',
  'Ana escribe en su propia postulación'
);
select pruebas.salir();

-- La encargada de Neza (atiende esa sucursal) también escribe.
select pruebas.entrar_como(:'encargada', 'empresa');
select is(
  pruebas.pista(format($$ select public.enviar_mensaje(%L, 'Sí, cuéntame de tu experiencia.') $$, :'p_ana')),
  'bien',
  'la encargada de Neza escribe en el hilo de su postulante'
);
select pruebas.salir();

-- El reclutador de Metepec no atiende Neza: no escribe.
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(
  pruebas.pista(format($$ select public.enviar_mensaje(%L, 'Hola') $$, :'p_ana')),
  'sin_permiso',
  'el reclutador de otra sucursal no escribe en ese hilo'
);
select pruebas.salir();

-- Una empresa ajena tampoco.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  pruebas.pista(format($$ select public.enviar_mensaje(%L, 'Hola') $$, :'p_ana')),
  'sin_permiso',
  'una empresa ajena no escribe en el hilo'
);
select pruebas.salir();

-- Un candidato ajeno (Bety) no escribe en la postulación de Ana.
select pruebas.entrar_como(:'bety', 'candidato');
select is(
  pruebas.pista(format($$ select public.enviar_mensaje(%L, 'Hola') $$, :'p_ana')),
  'sin_permiso',
  'otro candidato no escribe en un hilo ajeno'
);
select pruebas.salir();

-- El filtro de contacto avisa (no bloquea): un teléfono marca alerta_contacto sin fallar.
select pruebas.entrar_como(:'ana', 'candidato');
select public.enviar_mensaje(:'p_ana', 'Mi número es 55 1234 5678 por si acaso') as con_tel \gset
select pruebas.salir();
select is(
  (select alerta_contacto from public.mensajes where id = :'con_tel'),
  true,
  'un teléfono antes de confirmar entrevista marca la alerta de contacto'
);

-- RLS: Ana ve su hilo (3 mensajes); una empresa ajena no ve ninguno.
select pruebas.entrar_como(:'ana', 'candidato');
select ok(
  (select count(*) from public.mensajes where postulacion_id = :'p_ana') >= 3,
  'Ana ve los mensajes de su postulación'
);
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  (select count(*)::int from public.mensajes where postulacion_id = :'p_ana'),
  0,
  'una empresa ajena no ve los mensajes del hilo'
);
select pruebas.salir();

-- La empresa marca como leídos los mensajes del candidato.
select pruebas.entrar_como(:'encargada', 'empresa');
select lives_ok(
  format($$ select public.marcar_mensajes_leidos(%L) $$, :'p_ana'),
  'la empresa marca el hilo como leído'
);
select pruebas.salir();
select ok(
  (select bool_and(leido_empresa_en is not null) from public.mensajes
    where postulacion_id = :'p_ana' and autor_rol = 'candidato'),
  'los mensajes del candidato quedan como leídos por la empresa'
);

-- Hilo cerrado: si la postulación se retira, ya no se escribe.
select pruebas.entrar_como(:'ana', 'candidato');
select public.cambiar_estado_postulacion(:'p_ana', 'retirada');
select is(
  pruebas.pista(format($$ select public.enviar_mensaje(%L, 'Una más') $$, :'p_ana')),
  'hilo_cerrado',
  'no se escribe en una postulación retirada'
);
select pruebas.salir();

select * from finish();
rollback;
