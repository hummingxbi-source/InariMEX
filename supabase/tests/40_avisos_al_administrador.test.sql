-- Parte C · correo a los administradores (NT-46, D-089).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(18);

select pruebas.crear_usuario('fase0-admin2@pgtap.test', 'admin') as admin2 \gset
-- Lo que ya estaba pendiente en la base no cuenta.
select public.avisar_administradores();
delete from public.correo_outbox where tipo = 'pendientes_admin';

-- Los renglones del correo que le llegó a esa persona, y lo borra.
create function pruebas.correo_de(p_id uuid) returns text language plpgsql as $$
declare r text;
begin
  select string_agg((select string_agg((n ->> 'tipo') || ':' || (n ->> 'empresa'), ',')
                       from jsonb_array_elements(c.datos -> 'nuevas') n), ' | ') into r
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'pendientes_admin' and c.estado = 'pendiente';
  delete from public.correo_outbox where tipo = 'pendientes_admin';
  return coalesce(r, '');
end;
$$;

select has_table('public', 'avisos_admin', 'existe el registro de lo avisado');
select ok((select relrowsecurity from pg_class where oid = 'public.avisos_admin'::regclass), 'con RLS');
select ok(not has_table_privilege('authenticated', 'public.avisos_admin', 'select')
      and not has_table_privilege('service_role', 'public.avisos_admin', 'select'), 'y nadie lo lee desde la app');
select ok(not has_function_privilege('authenticated', 'public.avisar_administradores()', 'execute'), 'solo la tarea avisa');
select ok(not has_function_privilege('authenticated', 'privado.coincidencias_69b()', 'execute')
      and not has_function_privilege('authenticated', 'privado.pendientes_admin()', 'execute'),
  'nadie lee los pendientes sin pasar por el permiso');

select is(public.avisar_administradores(), 0, 'sin nada nuevo no hay correo');

insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values ('f0000000-0000-4000-8000-000000000046', 'Nueva Pgtap', 'pyme', 'salud', 'Toluca');
update public.organizaciones set estado_verificacion = 'en_revision' where id = 'f0000000-0000-4000-8000-000000000046';
select public.avisar_administradores();
select is((select count(distinct perfil_id)::int from public.correo_outbox
            where tipo = 'pendientes_admin' and perfil_id in (:'admin', :'admin2')), 2, 'les llega a todos los administradores');
select is((select count(*)::int from public.avisos where perfil_id = :'admin'), 0, 'solo por correo');
select is(pruebas.correo_de(:'admin'), 'empresa:Nueva Pgtap', 'empresa por verificar');
select public.avisar_administradores();
select is(pruebas.correo_de(:'admin'), '', 'lo mismo no se avisa dos veces');

-- Se pide corregir y la empresa vuelve a mandar, todo entre dos vueltas de la tarea.
insert into public.verificaciones (organizacion_id, tipo, resultado) values ('f0000000-0000-4000-8000-000000000046', 'resolucion', 'enviada');
select public.avisar_administradores();
select is(pruebas.correo_de(:'admin'), 'empresa:Nueva Pgtap', 'si la vuelve a mandar, sí');

-- Varias juntas: un solo correo, con la lista 69-B primero.
insert into public.sucursales (organizacion_id, nombre_corto, domicilio, municipio, cp)
values (:org, 'Toluca', 'Calle Tres 3', 'Toluca', '50000');
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado, constancia_path) values
  (:org, 'PGT010101AB1', 'Hospital Pgtap SA de CV', '57000', 'verificado', null),
  (:otra, 'PGT010101AB2', 'Ajena Pgtap SA de CV', '57000', 'pendiente', 'f0000000-0000-4000-8000-000000000002/constancias/a.pdf'),
  (:org, 'PGT010101AB3', 'Sin constancia SA de CV', '57000', 'pendiente', null);
update public.verificaciones set creado_en = now() - interval '9 days' where organizacion_id = :org;
insert into public.lista_69b (rfc, situacion) values ('PGT010101AB1', 'presunto');
select public.avisar_administradores();
select is(pruebas.correo_de(:'admin'),
  'lista_69b:Hospital Jardín Pgtap,rfc:Empresa Ajena Pgtap,sucursal:Hospital Jardín Pgtap', 'varias cosas, un correo');
update public.lista_69b set situacion = 'definitivo' where rfc = 'PGT010101AB1';
select public.avisar_administradores();
select is(pruebas.correo_de(:'admin'), 'lista_69b:Hospital Jardín Pgtap', 'si pasa a definitivo, se avisa otra vez');

-- Apagarlo y quién ya no cuenta -----------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from public.mis_preferencias_avisos()), 0, 'sin segundo factor no hay preferencias');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select categoria || ':' || frecuencia from public.mis_preferencias_avisos()), 'administracion:siempre', 'llegan mientras no los apague');
select public.guardar_preferencia_avisos('administracion', 'nunca');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista($$ select public.guardar_preferencia_avisos('administracion', 'siempre') $$), 'sin_permiso', 'una empresa no los pide');
select pruebas.salir();
update auth.users set banned_until = now() + interval '1 day' where id = :'admin2';
update public.organizaciones set estado_verificacion = 'correccion_pedida' where id = 'f0000000-0000-4000-8000-000000000046';
select public.avisar_administradores();
update public.organizaciones set estado_verificacion = 'en_revision' where id = 'f0000000-0000-4000-8000-000000000046';
select is(public.avisar_administradores(), 1, 'volvió a la cola');
select is((select count(*)::int from public.correo_outbox where tipo = 'pendientes_admin' and perfil_id in (:'admin', :'admin2')), 0,
  'ni a quien lo apagó ni a quien está bloqueado');

select * from finish();
rollback;
