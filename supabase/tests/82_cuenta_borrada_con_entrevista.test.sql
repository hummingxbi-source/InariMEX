-- Parte C · borrar la cuenta con una entrevista agendada avisa a la empresa (D-148).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(9);
delete from public.entrevistas;
delete from public.correo_outbox;
delete from public.avisos;

select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista'), public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.agendar_entrevista(:'p_ana', 'llamada', now() + interval '3 days') as e \gset
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select public.responder_entrevista(:'e', 'confirmada');
select pruebas.salir();

-- Una que ya pasó no avisa. Se prueba y se deshace.
savepoint antes;
alter table public.entrevistas disable trigger user;
update public.entrevistas set inicia_en = now() - interval '1 day' where id = :'e';
alter table public.entrevistas enable trigger user;
delete from public.correo_outbox;
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'bien', 'borra su cuenta con una entrevista pasada');
select pruebas.salir();
select is((select count(*)::int from public.correo_outbox where tipo = 'entrevista'), 0, 'y no se avisa');
rollback to antes;

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format('select public.borrar_cuenta(%L, %L)', :'ana', 'Lo pidió por correo')), 'bien', 'la borra un administrador');
select pruebas.salir();
select is((select string_agg(datos ->> 'momento', ',') from public.correo_outbox where perfil_id = :'encargada' and tipo = 'entrevista' and estado = 'pendiente'),
  'sin_cuenta', 'también avisa');
rollback to antes;

select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista('select public.borrar_mi_cuenta()'), 'bien', 'la borra ella, con la entrevista por venir');
select pruebas.salir();
select is((select string_agg(datos ->> 'momento', ',') from public.correo_outbox where perfil_id = :'encargada' and tipo = 'entrevista' and estado = 'pendiente'),
  'sin_cuenta', 'a quien la agendó le llega solo esto, no que ya había confirmado');
select is((select count(*)::int from public.avisos where perfil_id = :'encargada' and tipo = 'entrevista'), 1, 'y en la app');
select is((select count(*)::int from public.correo_outbox where tipo = 'entrevista' and estado = 'pendiente' and perfil_id <> :'encargada'), 0, 'a nadie más');
select ok(not exists (select 1 from public.correo_outbox where datos::text like '%' || :'ana' || '%' or datos::text ilike '%ana prueba%'), 'sin sus datos');
select * from finish();
rollback;
