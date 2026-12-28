-- Parte C · el administrador arma la terna de headhunting (RF-72, D-155).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(20);

\set h '''f7000000-0000-4000-8000-000000000089'''
insert into public.headhunting_solicitudes (id, organizacion_id, sucursal_id, puesto, sector, detalles)
values (:h, :org, :neza, 'Directora Pgtap', 'salud', 'Con experiencia en hospitales.');

create function pruebas.poner(p_nombre text, p_correo text default null, p_acuerdo boolean default true)
returns text language sql as $$
  select pruebas.pista(format('select public.poner_en_terna(%L, %L, %L, %L, %L)',
    'f7000000-0000-4000-8000-000000000089', p_nombre, 'Diez años de experiencia.', p_correo, p_acuerdo));
$$;
create function pruebas.quitar(p_lugar int) returns text language sql as $$
  select pruebas.pista(format('select public.quitar_de_terna(%L, %L)', 'f7000000-0000-4000-8000-000000000089', p_lugar));
$$;
create function pruebas.terna() returns text language sql security definer as $$
  select coalesce(string_agg(posicion || ':' || nombre, ',' order by posicion), '') from public.headhunting_ternas
   where solicitud_id = 'f7000000-0000-4000-8000-000000000089';
$$;
grant execute on function pruebas.poner(text, text, boolean), pruebas.quitar(int), pruebas.terna() to authenticated;

select ok(not has_function_privilege('anon', 'public.poner_en_terna(uuid, text, text, text, boolean)', 'execute')
      and not has_function_privilege('anon', 'public.quitar_de_terna(uuid, smallint)', 'execute'), 'sin sesión, nada');
select pruebas.entrar_como(:'duena', 'empresa');
select isnt(pruebas.poner('Persona Uno'), 'bien', 'la empresa no pone a nadie');
select isnt(pruebas.quitar(1), 'bien', 'ni quita');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select isnt(pruebas.poner('Persona Uno'), 'bien', 'sin segundo factor tampoco');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.poner('Persona Uno'), 'transicion_invalida', 'primero se empieza la búsqueda');
select public.mover_headhunting(:h, 'recibida', 'en_busqueda');
select is(pruebas.poner('Persona Uno', null, false), 'falta_acuerdo', 'sin su acuerdo no se presenta');
select is(pruebas.poner('Persona Uno', 'nadie@pgtap.test'), 'sin_cuenta', 'el correo tiene que ser de un candidato');
select is(pruebas.poner('Persona Uno', 'fase0-duena@pgtap.test'), 'sin_cuenta', 'no de una empresa');
select is(pruebas.poner('Persona Uno'), 'bien', 'alguien sin cuenta');
select is(pruebas.poner('Ana', ' FASE0-ana@pgtap.test '), 'bien', 'alguien con cuenta');
select is(pruebas.poner('Ana otra vez', 'fase0-ana@pgtap.test'), 'ya_en_terna', 'no dos veces la misma cuenta');
select is(pruebas.poner('Persona Tres'), 'bien', 'la tercera');
select is(pruebas.poner('Persona Cuatro'), 'terna_llena', 'no hay cuarta');
select is(pruebas.quitar(1), 'bien', 'se quita a una');
select is(pruebas.poner('Persona Nueva'), 'bien', 'y su lugar se usa otra vez');
select is(pruebas.terna(), '1:Persona Nueva,2:Ana,3:Persona Tres', 'cada quien en su lugar');
select public.mover_headhunting(:h, 'en_busqueda', 'terna_lista');
select is(pruebas.poner('Persona Tarde') || pruebas.quitar(1), 'transicion_invalidatransicion_invalida', 'enviada ya no cambia');
select pruebas.salir();

select is((select string_agg(accion || detalle::text, ',' order by id) from public.auditoria
            where recurso_id = :h and accion like 'headhunting.%terna' and (detalle ->> 'lugar') = '1'),
  'headhunting.poner_en_terna{"lugar": 1},headhunting.quitar_de_terna{"lugar": 1},headhunting.poner_en_terna{"lugar": 1}',
  'queda en la bitácora, sin nombres');
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.headhunting_ternas where solicitud_id = :h), 3, 'la empresa ya la ve');
select pruebas.salir();
select privado.eliminar_cuenta(:'ana', '{}');
select is(pruebas.terna(), '1:Persona Nueva,3:Persona Tres', 'quien borra su cuenta sale de la terna');

select * from finish();
rollback;
