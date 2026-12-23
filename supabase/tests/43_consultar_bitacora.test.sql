-- Parte C · consultar la bitácora (RF-83, D-093).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(18);

insert into public.auditoria (ocurrio_en, actor_id, actor_rol, accion, recurso_tipo, recurso_id, detalle) values
  ('2001-03-05 05:59:00+00', :'admin', 'admin', 'prueba.a', 'perfil', :'ana', '{"motivo": "x"}'),
  ('2001-03-05 06:00:00+00', :'encargada', 'empresa', 'prueba.b', 'vacante', :v_neza::text, '{}'),
  ('2001-03-06 05:59:00+00', null, null, 'prueba.c', 'organizacion', :org::text, '{}'),
  ('2001-03-06 06:00:00+00', gen_random_uuid(), 'candidato', 'prueba.b', 'perfil', gen_random_uuid()::text, '{}'),
  ('2001-03-06 06:01:00+00', :'admin', 'admin', 'prueba.d', 'config', 'clave.prueba', '{}'),
  ('2002-03-06 06:01:00+00', :'admin', 'admin', 'prueba.f', 'perfil', :'admin', '{}');

create function pruebas.acciones(sobre uuid default null, quien text default null, que text[] default null,
  desde date default '2001-01-01', hasta date default '2001-12-31', antes bigint default null)
returns text language sql as $$
  select string_agg(b.accion, ' ' order by b.id desc) from public.consultar_bitacora(que, quien, desde, hasta, sobre, antes) b
$$;
grant execute on function pruebas.acciones to authenticated;

select ok(not has_function_privilege('anon', 'public.consultar_bitacora(text[],text,date,date,uuid,bigint)', 'execute'), 'el visitante no');
select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.pista('select public.consultar_bitacora()'), 'sin_permiso', 'una empresa no la consulta');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista('select public.consultar_bitacora()'), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.acciones(), 'prueba.d prueba.b prueba.c prueba.b prueba.a', 'de lo más nuevo a lo más viejo');
select is(pruebas.acciones(quien => 'admin'), 'prueba.d prueba.a', 'por quién');
select is(pruebas.acciones(quien => 'app'), 'prueba.c', 'lo que hizo sola la app');
select is(pruebas.acciones(que => '{prueba.b}'), 'prueba.b prueba.b', 'por acción');
select is(pruebas.acciones(desde => '2001-03-05', hasta => '2001-03-05'), 'prueba.c prueba.b', 'el día es el del centro de México');
select is(pruebas.acciones(sobre => :'ana'), 'prueba.a', 'lo que le hicieron a una cuenta');
select is(pruebas.acciones(sobre => :'encargada'), 'prueba.b', 'y lo que hizo');
select is(pruebas.acciones(sobre => :org), 'prueba.c prueba.b', 'de una empresa, también lo de sus vacantes');
select is(pruebas.acciones(antes => (select b.id from public.consultar_bitacora('{prueba.c}') b)), 'prueba.b prueba.a', 'sigue donde se quedó');

select is((select (con_actor, recurso, empresa_id is null, cuenta_id)::text from public.consultar_bitacora('{prueba.a}')),
  (select format('(t,%s,t,%s)', case when p.nombre ~ '[ ,]' then '"' || p.nombre || '"' else coalesce(p.nombre, 'fase0-ana@pgtap.test') end, p.id)
     from public.perfiles p where p.id = :'ana'), 'dice a quién, y lleva a su cuenta');
select ok((select recurso like '%Hospital Jardín Pgtap' and empresa_id = :org from public.consultar_bitacora('{prueba.b}', 'empresa')),
  'dice qué vacante y de qué empresa');
select ok((select con_actor and actor is null and recurso is null and cuenta_id is null from public.consultar_bitacora('{prueba.b}', 'candidato')),
  'de lo borrado solo se sabe que hubo alguien');
select is((select recurso from public.consultar_bitacora('{prueba.d}')), 'clave.prueba', 'la configuración va por su clave');
select ok((select actor is not null and recurso is null and recurso_tipo = 'perfil' from public.consultar_bitacora('{prueba.f}')), 'sobre sí mismo no se repite el nombre');
select pruebas.salir();

insert into public.auditoria (accion) select 'prueba.e' from generate_series(1, 60);
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.consultar_bitacora('{prueba.e}')), 51, 'una página, y uno más para saber si hay otra');
select pruebas.salir();
select * from finish();
rollback;
