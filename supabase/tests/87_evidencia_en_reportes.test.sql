-- Parte C · fotos en los reportes (D-153).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(23);
update public.vacantes set publicada_en = now() where id = :v_neza;

-- Subir como lo hace Storage: con el rol y las políticas de quien tiene la sesión.
create function pruebas.subir(reporte text, archivo text default gen_random_uuid()::text) returns text language sql as $$
  select pruebas.pista(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'evidencias', reporte || '/' || archivo)) $$;
create function pruebas.cuantas() returns int language sql as $$
  select count(*)::int from storage.objects where bucket_id = 'evidencias' and name like current_setting('pruebas.reporte') || '/%' $$;
create function pruebas.por_limpiar() returns int language sql as $$
  select count(*)::int from public.archivos_por_limpiar(1000) where bucket = 'evidencias' and ruta like current_setting('pruebas.reporte') || '/%' $$;
grant execute on function pruebas.subir, pruebas.cuantas to authenticated;
select set_config('storage.allow_delete_query', 'true', true);

select is((select public from storage.buckets where id = 'evidencias'), false, 'el bucket es privado');
select is((select allowed_mime_types from storage.buckets where id = 'evidencias'),
  array['image/jpeg', 'image/png', 'image/webp'], 'solo imágenes');
select ok(not has_function_privilege('anon', 'public.evidencia_abierta(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.reportar(text,uuid,text,text,date)', 'execute'), 'sin cuenta, nada');

-- Subir ---------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select public.reportar('vacante', :v_neza, 'oferta_falsa', 'Esto pasó') as reporte \gset
select set_config('pruebas.reporte', :'reporte', true);
select is(pruebas.subir(:'reporte', '../x'), '42501', 'con un nombre raro no');
select is(pruebas.subir(gen_random_uuid()::text), '42501', 'ni en un reporte que no existe');
select is(pruebas.subir(:'reporte'), 'bien', 'quien reporta sube su foto');
select is(pruebas.subir(:'reporte'), 'bien', 'y otra');
select is(pruebas.subir(:'reporte'), 'bien', 'y otra');
select is(pruebas.subir(:'reporte'), '42501', 'hasta tres');
select is(pruebas.cuantas(), 0, 'ya no las puede ver, ni quien las mandó');
select pruebas.salir();
select is(pruebas.cuantas(), 3, 'pero están');
delete from storage.objects where bucket_id = 'evidencias' and name = (select max(name) from storage.objects where bucket_id = 'evidencias' and name like :'reporte' || '/%');

select pruebas.entrar_como(:'bety', 'candidato');
select is(pruebas.subir(:'reporte'), '42501', 'nadie sube al reporte de otra persona');
select pruebas.salir();
update public.reportes set creado_en = now() - interval '2 hours' where id = :'reporte';
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.subir(:'reporte'), '42501', 'ni pasada la primera hora');
select pruebas.salir();

-- Ver -----------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.cuantas(), 0, 'la empresa reportada no las ve');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin');
select is(pruebas.cuantas(), 0, 'un administrador sin su segundo factor tampoco');
select isnt(pruebas.pista(format('select public.evidencia_abierta(%L)', :'reporte')), 'bien', 'ni anota que la abrió');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.cuantas(), 2, 'con su segundo factor, sí');
select is(pruebas.pista(format('select public.evidencia_abierta(%L)', :'reporte')), 'bien', 'y queda anotado');
select pruebas.salir();
select is((select count(*)::int from public.auditoria where accion = 'evidencia.abrir' and recurso_id = :'reporte'), 1, 'en la bitácora');

-- Borrar --------------------------------------------------------------------------------------------
-- Se insertan ya viejas: Storage pone la fecha de hoy en cada cambio.
delete from storage.objects where bucket_id = 'evidencias' and name like :'reporte' || '/%';
insert into storage.objects (bucket_id, name, created_at, updated_at)
select 'evidencias', :'reporte' || '/' || gen_random_uuid(), now() - interval '200 days', now() - interval '200 days'
  from generate_series(1, 2);
select is(pruebas.por_limpiar(), 0, 'con el reporte abierto se quedan');
update public.reportes set estado = 'procede', nota = 'x', resuelto_en = now() - interval '89 days' where id = :'reporte';
select is(pruebas.por_limpiar(), 0, 'cerrado, 90 días más');
update public.reportes set resuelto_en = now() - interval '91 days' where id = :'reporte';
select is(pruebas.por_limpiar(), 2, 'y después se borran');
update public.reportes set resuelto_en = now(), reporta_id = null where id = :'reporte';
select is(pruebas.por_limpiar(), 2, 'o antes, si quien las mandó borró su cuenta');

select * from finish();
rollback;
