-- Parte B · Fase 0: sucursales, roles, RFC, semáforos y vacantes por sucursal (D-061).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

---------------------------------------------------------------------------------------------------
-- La base completa a la empresa
---------------------------------------------------------------------------------------------------
select is((select count(*)::int from public.sucursales where organizacion_id = :otra), 1,
  'toda empresa nace con una sucursal, aunque no lo sepa');
select is((select municipio from public.vacantes where id = :v_ajena), 'Toluca',
  'con un solo local, la vacante sale de ahí y toma su municipio');
select is(pruebas.pista(format($$ insert into public.vacantes (organizacion_id, titulo, sector) values (%L, 'Sin sede', 'salud') $$, :org)),
  'falta_sucursal', 'con varias sucursales hay que elegir una');
select is(pruebas.pista(format($$ insert into public.vacantes (organizacion_id, sucursal_id, titulo, sector)
  values (%L, %L, 'Cruzada', 'salud') $$, :otra, :neza)), '23503', 'una vacante no usa la sucursal de otra empresa');
select is(pruebas.pista(format($$ insert into public.miembro_sucursales values (%L, %L, %L) $$, :otra, :'ajena', :neza)),
  '23503', 'nadie atiende una sucursal de otra organización');
select is(pruebas.pista(format($$ insert into public.vacantes (organizacion_id, titulo, sector, contrato)
  values (%L, 'Prácticas', 'salud', 'practicas') $$, :otra)), '23514', 'ya no existe el contrato "prácticas"');

---------------------------------------------------------------------------------------------------
-- Quién ve qué sucursal
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.sucursales), 2, 'la dueña ve todas sus sucursales y ninguna ajena');
select is((select count(*)::int from public.vacantes), 2, 'la dueña ve las vacantes de todas');
select is((select count(*)::int from public.miembros), 3, 'la dueña ve a todo su equipo');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select results_eq('select id from public.sucursales', format('values (%L::uuid)', :neza), 'la encargada solo ve Neza');
select results_eq('select id from public.vacantes', format('values (%L::uuid)', :v_neza), 'y solo las vacantes de Neza');
select results_eq('select perfil_id from public.miembros', format('values (%L::uuid)', :'encargada'),
  'no ve los datos de quien trabaja en otra sede');
select is(pruebas.pista(format($$ insert into public.vacantes (organizacion_id, sucursal_id, titulo, sector)
  values (%L, %L, 'Intrusa', 'salud') $$, :org, :metepec)), '42501', 'no crea vacantes en otra sede');
select lives_ok(format($$ insert into public.vacantes (id, organizacion_id, titulo, sector)
  values ('f2000000-0000-4000-8000-0000000000aa', %L, 'Borrador de Neza', 'salud') $$, :org),
  'si atiende una sola sede, no tiene que elegirla');
select is((select sucursal_id from public.vacantes where id = 'f2000000-0000-4000-8000-0000000000aa'), :neza::uuid, 'y queda en Neza');
update public.vacantes set titulo = 'Hackeada' where id = :v_metepec;
select is(pruebas.pista(format($$ insert into public.sucursales (organizacion_id, nombre_corto) values (%L, 'Toluca') $$, :org)),
  '42501', 'la encargada no crea sucursales');
update public.organizaciones set nombre_comercial = 'Hackeada';
select is((select count(*)::int from public.organizacion_rfc), 0, 'la encargada no ve el RFC');
select pruebas.salir();
select is((select titulo from public.vacantes where id = :v_metepec), 'Enfermera Metepec', 'no edita vacantes de otra sede');
select is((select nombre_comercial from public.organizaciones where id = :org), 'Hospital Jardín Pgtap', 'solo la dueña edita la organización');

-- El reclutador prepara, no publica.
select pruebas.entrar_como(:'reclutador', 'empresa');
select lives_ok(format($$ insert into public.vacantes (id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max,
    turno, contrato, prestaciones) values ('f2000000-0000-4000-8000-0000000000bb', %L, 'Borrador de Metepec', 'salud',
    repeat('Descripción de prueba. ', 3), 12000, 14000, 'matutino', 'planta', '{de_ley}') $$, :org), 'el reclutador prepara un borrador');
select is(pruebas.pista($$ update public.vacantes set estado = 'publicada' where id = 'f2000000-0000-4000-8000-0000000000bb' $$),
  'sin_permiso', 'el reclutador no publica');
update public.vacantes set estado = 'pausada' where id = :v_metepec;
update public.vacantes set horario = 'Otro' where id = :v_metepec;
select pruebas.salir();
select is((select (estado, horario)::text from public.vacantes where id = :v_metepec), '(publicada,)', 'ni pausa ni edita una publicada');

---------------------------------------------------------------------------------------------------
-- RFC: privado, único y sin editar cuando ya se verificó
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');
select lives_ok(format($$ insert into public.organizacion_rfc (id, organizacion_id, rfc, razon_social, cp_fiscal) values
  ('f3000000-0000-4000-8000-000000000001', %L, 'HJP010101AA1', 'Jardín Pgtap SA', '57000') $$, :org), 'la dueña agrega su RFC');
select is((select tipo_persona from public.organizacion_rfc), 'moral', 'doce caracteres: persona moral');
select is(pruebas.pista(format($$ insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal)
  values (%L, 'HJP019901AA1', 'Mal', '57000') $$, :org)), '23514', 'rechaza un RFC con fecha imposible');
select is(pruebas.pista($$ update public.organizacion_rfc set estado = 'verificado' $$), '42501', 'no se verifica sola');
select pruebas.salir();

select pruebas.entrar_como(:'ajena', 'empresa');
select is(pruebas.pista(format($$ insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal)
  values (%L, 'HJP010101AA1', 'Copia', '57000') $$, :otra)), '23505', 'un RFC sirve para una sola organización');
select is((select count(*)::int from public.organizacion_rfc), 0, 'no ve el RFC de otra empresa');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.organizacion_rfc), 0, 'el candidato no ve RFC');
select is((select count(*)::int from public.organizacion_plan), 0, 'ni el plan de las empresas');
select is((select count(*)::int from public.sucursales where organizacion_id = :org), 2, 'sí ve el domicilio de las sucursales que contratan');
select pruebas.salir();

update public.organizacion_rfc set estado = 'verificado' where rfc = 'HJP010101AA1';
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista($$ update public.organizacion_rfc set rfc = 'HJP020202BB2' $$), 'rfc_verificado', 'un RFC verificado no se edita');

---------------------------------------------------------------------------------------------------
-- Sucursales: solo CDMX y Estado de México; el domicilio verificado se propone, no se cambia
---------------------------------------------------------------------------------------------------
select is(pruebas.pista(format($$ insert into public.sucursales (organizacion_id, nombre_corto, cp) values (%L, 'Puebla', '72000') $$, :org)),
  '23514', 'no registra una sucursal fuera de CDMX y Estado de México');
select is(pruebas.pista(format($$ insert into public.sucursales (organizacion_id, nombre_corto) values (%L, 'neza ') $$, :org)),
  '23505', 'no repite el nombre de una sucursal');
select is(pruebas.pista(format($$ insert into public.sucursales (organizacion_id, nombre_corto, estado_verificacion)
  values (%L, 'Toluca', 'verificada') $$, :org)), '42501', 'no da de alta una sucursal ya verificada');
select lives_ok(format($$ insert into public.sucursales (id, organizacion_id, nombre_corto, domicilio, municipio, cp)
  values ('f1000000-0000-4000-8000-000000000003', %L, 'Toluca', 'Calle Tres 3', 'Toluca', '50000') $$, :org), 'agrega una sucursal');
select is(pruebas.pista(format($$ insert into public.vacantes (organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min,
    sueldo_max, turno, contrato, prestaciones, estado) values (%L, 'f1000000-0000-4000-8000-000000000003', 'Nueva sede', 'salud',
    repeat('Descripción de prueba. ', 3), 12000, 14000, 'matutino', 'planta', '{de_ley}', 'publicada') $$, :org)),
  'sucursal_sin_verificar', 'no publica desde un domicilio sin revisar');
select is(pruebas.pista(format($$ update public.sucursales set domicilio = 'Otra calle 9' where id = %L $$, :neza)),
  'domicilio_verificado', 'no cambia directo un domicilio verificado');
select lives_ok(format($$ select public.proponer_domicilio(%L, 'Otra calle 9', 'Nezahualcóyotl', '57100', null, null) $$, :neza),
  'lo propone');
select is((select domicilio from public.sucursales where id = :neza), 'Calle Uno 1', 'y mientras tanto sigue el anterior');

---------------------------------------------------------------------------------------------------
-- Sueldo, prestaciones y plan al publicar
---------------------------------------------------------------------------------------------------
insert into public.vacantes (id, organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato)
values ('f2000000-0000-4000-8000-0000000000cc', :org, :neza, 'Por publicar', 'salud', repeat('Descripción de prueba. ', 3),
        9000, 14000, 'matutino', 'planta');
select is(pruebas.pista($$ update public.vacantes set estado = 'publicada' where id = 'f2000000-0000-4000-8000-0000000000cc' $$),
  'faltan_prestaciones', 'pide al menos las prestaciones de ley');
select is(pruebas.pista($$ update public.vacantes set estado = 'publicada', prestaciones = '{de_ley}'
  where id = 'f2000000-0000-4000-8000-0000000000cc' $$), 'sueldo_debajo_del_minimo', 'tiempo completo no baja del salario mínimo');
select is(pruebas.pista($$ update public.vacantes set estado = 'publicada', prestaciones = '{de_ley}', jornada = 'medio_tiempo'
  where id = 'f2000000-0000-4000-8000-0000000000cc' $$), 'bien', 'medio tiempo sí puede');
select is(pruebas.pista($$ update public.vacantes set sueldo_min = 5000 where titulo = 'Enfermera Neza' $$),
  'sueldo_debajo_del_minimo', 'tampoco se baja después de publicar');

-- Editar lo importante de una publicada se aparta para revisión; lo demás se guarda.
update public.vacantes set titulo = 'Otro puesto', sueldo_max = 90000, horario = 'De 7 a 15' where id = :v_neza;
select is((select (titulo, sueldo_max, horario)::text from public.vacantes where id = :v_neza), '("Enfermera Neza",14000,"De 7 a 15")',
  'la versión publicada no cambia hasta que se apruebe');
select is((select datos from public.cambios_por_revisar where vacante_id = :v_neza), '{"titulo": "Otro puesto", "sueldo_max": 90000}'::jsonb,
  'y el cambio queda por revisar');
select id as cambio from public.cambios_por_revisar where vacante_id = :v_neza \gset
select is(pruebas.pista(format($$ select public.resolver_cambio(%L, true) $$, :'cambio')), 'sin_permiso', 'la empresa no se aprueba sus cambios');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select lives_ok(format($$ select public.resolver_cambio(%L, true) $$, :'cambio'), 'Luis lo aprueba');
select lives_ok($$ select public.resolver_cambio((select id from public.cambios_por_revisar where sucursal_id is not null), true) $$,
  'y aprueba el domicilio');
select pruebas.salir();
select is((select (titulo, sueldo_min, sueldo_max, estado)::text from public.vacantes where id = :v_neza),
  '("Otro puesto",12000,90000,publicada)', 'la vacante toma los datos nuevos');
select is((select (domicilio, cp)::text from public.sucursales where id = :neza), '("Otra calle 9",57100)', 'y la sucursal también');

---------------------------------------------------------------------------------------------------
-- Semáforo del plan
---------------------------------------------------------------------------------------------------
select is(pruebas.pista(format($$ update public.organizacion_plan set estado = 'sin_plan' where organizacion_id = %L $$, :org)),
  'transicion_invalida', 'el plan no regresa a "sin plan"');
update public.organizacion_plan set estado = 'pago_pendiente' where organizacion_id = :org;
select is((select vence_en - now() from public.organizacion_plan where organizacion_id = :org), interval '5 days', 'cinco días de gracia');
insert into public.vacantes (id, organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, prestaciones)
values ('f2000000-0000-4000-8000-0000000000dd', :org, :neza, 'En gracia', 'salud', repeat('Descripción de prueba. ', 3),
        12000, 14000, 'matutino', 'planta', '{de_ley}');
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista($$ update public.vacantes set estado = 'publicada' where id = 'f2000000-0000-4000-8000-0000000000dd' $$),
  'sin_plan', 'en gracia no publica nuevas');
select is(pruebas.pista(format($$ update public.vacantes set estado = 'pausada' where id = %L $$, :v_neza)), 'bien', 'pero pausa');
select is(pruebas.pista(format($$ update public.vacantes set estado = 'publicada' where id = %L $$, :v_neza)), 'bien', 'y reactiva las que tenía');
select is(pruebas.pista($$ update public.organizacion_plan set estado = 'activo' $$), '42501', 'la empresa no se activa el plan');
select pruebas.salir();
-- Se acaba la gracia sin que corra ninguna tarea.
update public.organizacion_plan set vence_en = now() - interval '1 minute' where organizacion_id = :org;
select is((select estado from privado.plan_de(:org)), 'vencido', 'la gracia que terminó ya cuenta como vencida');
select pruebas.entrar_como(:'ana', 'candidato');
select is((select count(*)::int from public.vacantes where organizacion_id = :org), 0, 'con el plan vencido no se ven sus vacantes');
select is(pruebas.pista(format($$ select public.postularme(%L) $$, :v_metepec)), 'vacante_no_disponible', 'ni reciben postulaciones');
select pruebas.salir();
-- Máximo dos gracias al año.
update public.organizacion_plan set estado = 'activo', vence_en = null where organizacion_id = :org;
update public.organizacion_plan set estado = 'pago_pendiente' where organizacion_id = :org;
update public.organizacion_plan set estado = 'activo', vence_en = null where organizacion_id = :org;
update public.organizacion_plan set estado = 'pago_pendiente' where organizacion_id = :org;
select is((select estado from public.organizacion_plan where organizacion_id = :org), 'vencido', 'a la tercera en el año ya no hay gracia');

select * from finish();
rollback;
