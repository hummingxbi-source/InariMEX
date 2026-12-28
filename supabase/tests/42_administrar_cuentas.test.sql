-- Parte C · administrar cuentas (RF-81, D-092).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(28);
delete from public.correo_outbox where true;

create function pruebas.avisos_de_cuenta() returns text language plpgsql security definer as $$
declare r text;
begin
  select string_agg(coalesce(u.email, c.correo) || ':' || (c.datos ->> 'que') || ':' || (c.datos ->> 'motivo'), ',' order by c.creado_en, c.id)
    into r from public.correo_outbox c left join auth.users u on u.id = c.perfil_id
   where c.tipo = 'cuenta_cambiada' and c.estado = 'pendiente';
  delete from public.correo_outbox where tipo = 'cuenta_cambiada';
  return r;
end;
$$;

-- Quién puede -----------------------------------------------------------------------------------------
select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.pista('select public.buscar_cuentas(''ana'')'), 'sin_permiso', 'una empresa no busca cuentas');
select is(pruebas.pista(format($$ select public.cambiar_estado_cuenta(%L, 'suspendido', 'x') $$, :'ana')), 'sin_permiso', 'ni suspende');
select is(pruebas.pista(format($$ select public.borrar_cuenta(%L, 'x') $$, :'ana')), 'sin_permiso', 'ni borra');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista(format($$ select public.ver_cuenta(%L) $$, :'ana')), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();

-- Buscar y ver ----------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select string_agg(correo, ',') from public.buscar_cuentas('FASE0-ana')), 'fase0-ana@pgtap.test', 'busca por parte del correo');
select is((select count(*)::int from public.buscar_cuentas('fase0%')), 0, 'los comodines se toman como texto');
select is((select count(*)::int from public.buscar_cuentas('fase0-admin')), 0, 'un administrador no sale');
select is((select (rol, estado, postulaciones, empresa)::text from public.ver_cuenta(:'ana')), '(candidato,activo,1,)', 've a la candidata');
select is((select (empresa, puesto_en_equipo, unico_dueno)::text from public.ver_cuenta(:'duena')), '("Hospital Jardín Pgtap",dueno,t)', 'y a la dueña');
select is((select count(*)::int from public.ver_cuenta(:'admin')), 0, 'a un administrador no');

-- Suspender -------------------------------------------------------------------------------------------
select is(pruebas.pista(format($$ select public.cambiar_estado_cuenta(%L, 'suspendido', ' ') $$, :'ana')), 'falta_motivo', 'pide motivo');
select is(pruebas.pista(format($$ select public.cambiar_estado_cuenta(%L, 'suspendido', 'x') $$, :'admin')), 'transicion_invalida', 'no a un administrador');
select pruebas.salir();
insert into auth.sessions (id, user_id, created_at, updated_at) values ('a0000000-0000-4000-8000-000000000001', :'ana', now(), now());
select pruebas.entrar_como(:'ana', 'candidato');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb
  || '{"session_id": "a0000000-0000-4000-8000-000000000001"}')::text, true);
select is(pruebas.pista('select public.revisar_cuenta_activa()'), 'bien', 'activa, pasa');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_estado_cuenta(:'ana', 'suspendido', 'Mensajes ofensivos');
select is(pruebas.pista(format($$ select public.cambiar_estado_cuenta(%L, 'suspendido', 'x') $$, :'ana')), 'transicion_invalida', 'no dos veces');
select ok(exists (select 1 from public.buscar_cuentas() where id = :'ana'), 'sin texto, salen las suspendidas');
select pruebas.salir();
select is((select count(*)::int from auth.sessions where user_id = :'ana'), 0, 'se cierran sus sesiones');
select ok((select banned_until > now() + interval '90 years' from auth.users where id = :'ana'), 'Auth ya no la deja entrar');
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista('select public.revisar_cuenta_activa()'), 'cuenta_suspendida', 'y el token que tenía deja de servir');
select pruebas.salir();
select ok((select 'pgrst.db_pre_request=public.revisar_cuenta_activa' = any (rolconfig) from pg_roles where rolname = 'authenticator'),
  'PostgREST lo revisa en cada petición');
select is(pruebas.avisos_de_cuenta(), 'fase0-ana@pgtap.test:suspendido:Mensajes ofensivos', 'se le avisa por qué');

select privado.encolar_correo('postulacion_enviada', :'ana', null, '{}');
select privado.encolar_correo('postulacion_enviada', :'bety', null, '{}');
select is((select string_agg(correo, ',') from public.tomar_correos(50)), 'fase0-bety@pgtap.test', 'a una cuenta suspendida no se le mandan otros correos');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_estado_cuenta(:'ana', 'activo', 'Lo aclaró');
select pruebas.salir();
select ok((select banned_until is null from auth.users where id = :'ana'), 'reactivada, puede entrar');
select is((select string_agg(detalle::text, ' ' order by id) from public.auditoria where accion = 'cuenta.estado' and recurso_id = :'ana'),
  '{"estado": "suspendido", "motivo": "Mensajes ofensivos"} {"estado": "activo", "motivo": "Lo aclaró"}', 'los dos cambios quedan en la bitácora');

-- Borrar ----------------------------------------------------------------------------------------------
delete from public.correo_outbox where true;
insert into storage.objects (bucket_id, name) values ('fotos-candidatos', :'ana' || '/foto.webp');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format($$ select public.borrar_cuenta(%L, 'x') $$, :'duena')), 'ultimo_dueno', 'la única dueña no se borra');
select is(pruebas.pista(format($$ select public.borrar_cuenta(%L, 'x') $$, :'ana')), 'foto_sin_borrar', 'antes va su foto');
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'fotos-candidatos' and name = :'ana' || '/foto.webp';
select public.borrar_cuenta(:'ana', 'Cuenta falsa');
select pruebas.salir();
select is((select count(*)::int from auth.users where id = :'ana'), 0, 'el administrador borra la foto y la cuenta');
select is((select (actor_id, detalle)::text from public.auditoria where accion = 'cuenta.borrar' and recurso_id = :'ana'),
  format('(%s,"{""motivo"": ""Cuenta falsa""}")', :'admin'), 'queda quién la borró y por qué');
select is(pruebas.avisos_de_cuenta(), 'fase0-ana@pgtap.test:borrada:Cuenta falsa', 'y se le avisa a su correo');

select * from finish();
rollback;
