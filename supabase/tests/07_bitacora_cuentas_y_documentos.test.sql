-- Parte C · borrar cuentas sin tocar la bitácora, y registro de documentos personales (D-080).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

---------------------------------------------------------------------------------------------------
-- Se borra una cuenta que ya hizo cosas.
---------------------------------------------------------------------------------------------------
select pruebas.crear_usuario('se-va@pgtap.test', 'admin') as seva \gset
select pruebas.entrar_como(:'seva', 'admin', 'aal2');
select public.anotar_segundo_factor(true);
select pruebas.salir();
select lives_ok(format('delete from auth.users where id = %L', :'seva'), 'se borra una cuenta con registros');
select is(
  (select count(*)::int from public.auditoria where actor_id = :'seva' and accion = 'segundo_factor.activar'),
  1, 'la bitácora conserva quién lo hizo'
);
select throws_ok(
  format('update public.auditoria set actor_id = null where actor_id = %L', :'seva'),
  '42501', null, 'la bitácora sigue sin aceptar cambios'
);

-- Ninguna tabla que no acepta cambios puede tener una llave que los provoque al borrar una cuenta.
select is_empty($$
  select c.conrelid::regclass from pg_constraint c
   where c.contype = 'f' and c.confdeltype in ('n', 'd')
     and exists (
       select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid
        where t.tgrelid = c.conrelid and p.proname in ('bitacora_inmutable', 'historial_inmutable')
     )
$$, 'ninguna llave foránea modifica una tabla inmutable');

---------------------------------------------------------------------------------------------------
-- Quién abre una INE o una constancia, y cuándo se borra la INE.
---------------------------------------------------------------------------------------------------
\set org 'f0000000-0000-4000-8000-0000000000c7'
insert into public.organizaciones (id, nombre_comercial, sector, municipio, estado_verificacion)
values (:'org', 'Fonda Bitácora', 'restaurantes', 'Toluca', 'en_revision');

select ok(
  not has_function_privilege('anon', 'public.documento_abierto(uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.identificacion_borrada(uuid)', 'execute'),
  'el visitante no llama a estas funciones'
);
select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select throws_ok(format($$ select public.documento_abierto(%L, 'frente') $$, :'org'), '42501', null, 'una empresa no anota lecturas');
select throws_ok(format('select public.identificacion_borrada(%L)', :'org'), '42501', null, 'ni borrados');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select throws_ok(format($$ select public.documento_abierto(%L, 'frente') $$, :'org'), '42501', null, 'el admin sin segundo factor tampoco');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.documento_abierto(:'org', 'frente');
select results_eq(
  format($$ select actor_id, detalle ->> 'documento' from public.auditoria
            where accion = 'documento.abrir' and recurso_id = %L $$, :'org'),
  format($$ values (%L::uuid, 'frente') $$, :'admin'),
  'queda quién abrió qué documento y de qué empresa'
);
select throws_ok(format($$ select public.documento_abierto(%L, 'selfie') $$, :'org'), '23514', null, 'solo documentos conocidos');
select throws_ok(format('select public.documento_abierto(%L, null)', :'org'), '23514', null, 'el documento es obligatorio');
select throws_ok(format('select public.identificacion_borrada(%L)', :'org'), '23514', null, 'no se anota el borrado antes de decidir');
select pruebas.salir();

update public.organizaciones set estado_verificacion = 'verificada' where id = :'org';
insert into storage.objects (bucket_id, name) values ('identificaciones', :'org' || '/reverso');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select throws_ok(format('select public.identificacion_borrada(%L)', :'org'), '23514', null, 'ni mientras quede un lado guardado');
select pruebas.salir();
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'identificaciones' and name = :'org' || '/reverso';
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select lives_ok(format('select public.identificacion_borrada(%L)', :'org'), 'ya borrada, se anota');
select pruebas.salir();
select is(
  (select count(*)::int from public.auditoria where accion = 'identificacion.borrar' and recurso_id = :'org'),
  1, 'el borrado de la INE queda en la bitácora'
);

select * from finish();
rollback;
