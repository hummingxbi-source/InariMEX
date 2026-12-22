-- Parte C · limpieza de datos (D-086).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(27);

-- Archivos del escenario que tocaría borrar, sin contar lo que ya hubiera en la base.
create function pruebas.por_limpiar() returns text language sql as $$
  select coalesce(string_agg(bucket || ':' || split_part(ruta, '/', 2), ',' order by bucket, ruta), '')
    from public.archivos_por_limpiar(1000)
   where ruta ~ '^f0000000-0000-4000-8000-00000000000[129]/' or ruta like '%/pgtap.webp'
$$;
create function pruebas.archivo(p_bucket text, p_ruta text, p_dias integer, p_de uuid default null)
returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id, created_at, updated_at)
  values (p_bucket, p_ruta, p_de::text, now() - make_interval(days => p_dias), now() - make_interval(days => p_dias));
$$;
create function pruebas.existe(p_org uuid) returns boolean language sql as $$
  select exists (select 1 from public.organizaciones where id = p_org)
$$;
select set_config('storage.allow_delete_query', 'true', true);

select ok(not has_function_privilege('authenticated', 'public.archivos_por_limpiar(integer)', 'execute')
      and not has_function_privilege('authenticated', 'public.terminar_limpieza(integer)', 'execute')
      and not has_function_privilege('anon', 'public.terminar_limpieza(integer)', 'execute'), 'solo la llama el servidor');

-- Archivos ------------------------------------------------------------------------------------------
select pruebas.archivo('identificaciones', :org || '/frente', 1, :'duena');
select pruebas.archivo('logos-empresas', :org || '/logo.webp', 400);
select pruebas.archivo('fotos-candidatos', :'ana' || '/foto.webp', 400, :'ana');
select is(pruebas.por_limpiar(), '', 'lo que está en uso no se toca');

insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values ('f0000000-0000-4000-8000-000000000009', 'Sin terminar Pgtap', 'pyme', 'salud', 'Toluca');
insert into public.miembros (organizacion_id, perfil_id, rol)
values ('f0000000-0000-4000-8000-000000000009', :'nuevo', 'dueno');
select pruebas.archivo('identificaciones', 'f0000000-0000-4000-8000-000000000009/frente', 29, :'nuevo');
select is(pruebas.por_limpiar(), '', 'una INE sin enviar espera 30 días');
select pruebas.archivo('identificaciones', 'f0000000-0000-4000-8000-000000000009/reverso', 31, :'nuevo');
select is(pruebas.por_limpiar(), 'identificaciones:reverso', 'y después se borra');
insert into public.config (clave, valor) values ('limpieza.dias_ine_sin_enviar', '0');
select is(pruebas.por_limpiar(), '', 'con 0 se apaga');
delete from public.config where clave = 'limpieza.dias_ine_sin_enviar';
update public.organizaciones set estado_verificacion = 'en_revision' where id = 'f0000000-0000-4000-8000-000000000009';
select is(pruebas.por_limpiar(), '', 'mientras se revisa, no se borra');
delete from public.miembros where perfil_id = :'nuevo';
select is(pruebas.por_limpiar(), 'identificaciones:frente,identificaciones:reverso', 'salvo que su dueño ya no esté');
delete from storage.objects where name like 'f0000000-0000-4000-8000-000000000009/%';

select pruebas.archivo('constancias-fiscales', :otra || '/' || gen_random_uuid(), 29);
select is(pruebas.por_limpiar(), '', 'una constancia suelta espera 30 días');
select pruebas.archivo('constancias-fiscales', :otra || '/' || gen_random_uuid(), 31);
select ok(pruebas.por_limpiar() like 'constancias-fiscales:%', 'y después se borra');
delete from storage.objects where name like :otra || '/%';

select pruebas.archivo('fotos-candidatos', gen_random_uuid() || '/pgtap.webp', 0);
select is(pruebas.por_limpiar(), '', 'una foto recién subida tiene un día de margen');
select pruebas.archivo('fotos-candidatos', gen_random_uuid() || '/pgtap.webp', 2);
select is(pruebas.por_limpiar(), 'fotos-candidatos:pgtap.webp', 'la foto de quien ya no existe se borra');
select pruebas.archivo('logos-empresas', gen_random_uuid() || '/pgtap.webp', 2);
select is(pruebas.por_limpiar(), 'fotos-candidatos:pgtap.webp,logos-empresas:pgtap.webp', 'y el logo de una empresa borrada');
delete from storage.objects where name like '%/pgtap.webp';

-- Empresa cerrada -----------------------------------------------------------------------------------
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado) values
  (:org, 'PGT010101AB1', 'Hospital Pgtap SA de CV', '57000', 'verificado'),
  (:org, 'PGT010101AB2', 'De alguien más SA de CV', '57000', 'rechazado');
insert into public.seguridad_eventos (organizacion_id, a_estado, motivo) values
  (:org, 'pausada', 'Dos reportes'), (:org, 'normal', null);
select pruebas.entrar_como(:'duena', 'empresa');
select public.solicitar_cierre();
select pruebas.salir();
update public.organizaciones set cierre_solicitado_en = now() - interval '89 days' where id = :org;
select is(pruebas.por_limpiar(), '', 'a los 89 días conserva sus archivos');
select public.terminar_limpieza();
select ok(pruebas.existe(:org), 'y sus datos');

update public.organizaciones set cierre_solicitado_en = now() - interval '91 days' where id = :org;
select is(pruebas.por_limpiar(), '', 'con un video sin borrar, espera');
update public.postulaciones set video_uid = null where organizacion_id = :org;
update public.sucursales set estado_seguridad = 'pausada' where id = :neza;
select is(pruebas.por_limpiar(), '', 'con algo pausado por seguridad, también');
update public.sucursales set estado_seguridad = 'normal' where id = :neza;
insert into public.config (clave, valor) values ('limpieza.dias_empresa_cerrada', '0');
select is(pruebas.por_limpiar(), '', 'con 0 se apaga');
delete from public.config where clave = 'limpieza.dias_empresa_cerrada';

select is(pruebas.por_limpiar(), 'identificaciones:frente,logos-empresas:logo.webp', 'a los 90 días, primero sus archivos');
select public.terminar_limpieza();
select ok(pruebas.existe(:org), 'con archivos todavía no se borra');
delete from storage.objects where name like :org || '/%';
select public.terminar_limpieza(2);
select ok(not pruebas.existe(:org), 'sin archivos, se borra');
select ok(pruebas.existe(:otra), 'las demás empresas siguen');
select is((select count(*)::int from public.vacantes where organizacion_id = :org)
        + (select count(*)::int from public.postulaciones where organizacion_id = :org), 0, 'se van vacantes y postulaciones');
select is((select string_agg(email, ',' order by email) from auth.users
            where id in (:'duena', :'encargada', :'reclutador', :'ana', :'bety')),
  'fase0-ana@pgtap.test,fase0-bety@pgtap.test,fase0-encargada@pgtap.test,fase0-reclutador@pgtap.test',
  'se borra la cuenta de la dueña y ninguna otra');
select is((select detalle from public.auditoria where accion = 'empresa.borrar' and recurso_id = :org), '{"cuentas": 1}'::jsonb,
  'queda en la bitácora');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select results_eq(
  format($$ select rfcs, historial #>> '{0,motivo}', jsonb_array_length(historial) from public.empresas_cerradas where id = %L $$, :org),
  $$ values (array['PGT010101AB1'], 'Dos reportes', 1) $$, 'el administrador ve su RFC verificado y su historial');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is((select count(*)::int from public.empresas_cerradas), 0, 'una empresa no');
select pruebas.salir();
select lives_ok(
  format($$ insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal)
            values (%L, 'PGT010101AB1', 'Hospital Pgtap SA de CV', '57000') $$, :otra),
  'y ese RFC se puede volver a registrar');

select * from finish();
rollback;
