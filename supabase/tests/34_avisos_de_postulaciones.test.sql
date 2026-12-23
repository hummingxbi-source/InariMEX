begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(27);

create function pruebas.nuevos(p_correo text) returns text language sql as $$
  select string_agg((x.v ->> 'titulo') || ':' || (x.v ->> 'nuevos'), ',' order by x.v ->> 'titulo')
    from public.correo_outbox c join auth.users u on u.id = c.perfil_id
    cross join jsonb_array_elements(c.datos -> 'vacantes') x (v)
   where c.tipo = 'postulantes_nuevos' and c.estado = 'pendiente' and u.email = p_correo
$$;

-- El escenario ya trae dos postulaciones: Ana a Neza y Bety a Metepec ------------------------------
select is((select count(*)::int from public.correo_outbox
  where tipo = 'postulacion_enviada' and perfil_id in (:'ana', :'bety')), 2,
  'NT-03: a cada candidata, su comprobante');
select is(pruebas.nuevos('fase0-encargada@pgtap.test'), 'Enfermera Neza:1', 'NT-10: a la encargada de Neza');
select is(pruebas.nuevos('fase0-reclutador@pgtap.test'), 'Enfermera Metepec:1', 'al reclutador de Metepec');
select is(pruebas.nuevos('fase0-duena@pgtap.test'), null, 'a la dueña no, si hay quien atienda');
select ok((select datos::text not ilike '%ana%' from public.correo_outbox c
  where tipo = 'postulantes_nuevos' and perfil_id = :'encargada'), 'el aviso no lleva nombres');

select pruebas.entrar_como(:'bety', 'candidato');
select public.postularme(:v_neza) as p_bety2 \gset
select public.postularme(:v_ajena) as p_bety3 \gset
select pruebas.salir();
select is(pruebas.nuevos('fase0-encargada@pgtap.test'), 'Enfermera Neza:2', 'la segunda se suma al mismo correo');
select is(pruebas.nuevos('fase0-ajena@pgtap.test'), 'Enfermera ajena:1', 'sin nadie asignado, al dueño');

-- Primero del día al momento; después, cada 2 horas ------------------------------------------------
select ok((select enviar_desde <= now() from public.correo_outbox
  where tipo = 'postulantes_nuevos' and perfil_id = :'encargada'), 'el primero del día sale al momento');
update public.correo_outbox set estado = 'enviado', terminado_en = now()
 where tipo = 'postulantes_nuevos' and perfil_id = :'encargada';
select privado.sumar_postulante(:'encargada', :v_neza, 'Enfermera Neza');
select is((select enviar_desde - now() from public.correo_outbox
  where tipo = 'postulantes_nuevos' and perfil_id = :'encargada' and estado = 'pendiente'),
  interval '2 hours', 'el siguiente espera 2 horas');
update public.correo_outbox set intentos = 1 where perfil_id = :'encargada' and estado = 'pendiente';
select privado.sumar_postulante(:'encargada', :v_neza, 'Enfermera Neza');
select is((select count(*)::int from public.correo_outbox
  where tipo = 'postulantes_nuevos' and perfil_id = :'encargada' and estado = 'pendiente'), 2,
  'uno que ya se intentó no cambia de contenido');
delete from public.correo_outbox where perfil_id = :'encargada';

-- Preferencias -------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select results_eq('select * from public.mis_preferencias_avisos()', $$ values ('postulantes', 'siempre') $$,
  'cada quien ve solo lo de su tipo de cuenta');
select throws_ok('select * from public.preferencias_aviso', '42501', null, 'la llave de baja no se lee desde la app');
select is(pruebas.pista($$ select public.guardar_preferencia_avisos('postulaciones', 'nunca') $$), 'sin_permiso',
  'ni cambia avisos de otro tipo de cuenta');
select public.guardar_preferencia_avisos('postulantes', 'diario');
select pruebas.salir();
select privado.sumar_postulante(:'encargada', :v_neza, 'Enfermera Neza');
select ok((select (enviar_desde at time zone 'America/Mexico_City')::time = '08:00' and enviar_desde > now()
             and enviar_desde <= now() + interval '1 day'
  from public.correo_outbox where perfil_id = :'encargada'), 'diario: a las 8:00');
select pruebas.entrar_como(:'encargada', 'empresa');
select public.guardar_preferencia_avisos('postulantes', 'nunca');
select pruebas.salir();
select is((select estado from public.correo_outbox where perfil_id = :'encargada'), 'cancelado',
  'al apagarlos se cancela el que esperaba');
select privado.sumar_postulante(:'encargada', :v_neza, 'Enfermera Neza');
select is(pruebas.nuevos('fase0-encargada@pgtap.test'), null, 'y ya no se junta otro');

-- NT-04 --------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select pruebas.salir();
select results_eq(
  format($$ select datos ->> 'estado', estado, enviar_desde - now() from public.correo_outbox
    where tipo = 'postulacion_movida' and perfil_id = %L $$, :'ana'),
  $$ values ('vista', 'pendiente', interval '10 minutes') $$, 'avisa que la vieron; "en revisión" no'
);
select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'descartado', 'Un mensaje de prueba');
select pruebas.salir();
select results_eq(
  format($$ select datos ->> 'estado' from public.correo_outbox
    where tipo = 'postulacion_movida' and estado = 'pendiente' and perfil_id = %L $$, :'ana'),
  $$ values ('descartado') $$, 'si la mueven enseguida, solo llega lo último'
);
select ok((select bool_and(datos::text not like '%Un mensaje de prueba%') from public.correo_outbox), 'el mensaje de la empresa se lee en la app, no en el correo');

-- Baja de un clic ----------------------------------------------------------------------------------
select baja as llave from public.preferencias_aviso where perfil_id = :'ana' \gset
update public.correo_outbox set enviar_desde = now() where perfil_id = :'ana';
set local role service_role;
select results_eq(
  format($$ select tipo, baja from public.tomar_correos(50) where correo = 'fase0-ana@pgtap.test' order by tipo $$),
  format($$ values ('postulacion_enviada', null::uuid), ('postulacion_movida', %L::uuid) $$, :'llave'),
  'solo lo que se puede apagar lleva su llave'
);
select is(public.baja_de_avisos(:'llave'), 'postulaciones', 'la llave apaga su categoría');
select is(public.baja_de_avisos(:'llave'), 'postulaciones', 'usarla otra vez da lo mismo');
select is(public.baja_de_avisos(gen_random_uuid()), null, 'una llave inventada no hace nada');
reset role;
select is((select frecuencia from public.preferencias_aviso where perfil_id = :'ana'), 'nunca', 'queda apagado');
select pruebas.entrar_como(:'ana', 'candidato');
select throws_ok(format('select public.baja_de_avisos(%L)', :'llave'), '42501', null, 'la baja solo la corre el servidor');
select pruebas.salir();

-- Retirarse cancela el aviso pendiente.
select pruebas.entrar_como(:'reclutador', 'empresa');
select public.cambiar_estado_postulacion(:'p_bety', 'vista');
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select public.cambiar_estado_postulacion(:'p_bety', 'retirada');
select pruebas.salir();
select is((select estado from public.correo_outbox where tipo = 'postulacion_movida' and perfil_id = :'bety'),
  'cancelado', 'si se retira, ya no se le avisa');
delete from auth.users where id = :'bety';
select is((select count(*)::int from public.preferencias_aviso where perfil_id = :'bety'), 0,
  'borrar la cuenta borra sus preferencias');

select * from finish();
rollback;
