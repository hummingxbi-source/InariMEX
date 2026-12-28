-- Parte C · las solicitudes de headhunting en el panel (RF-71, NT-18, NT-19, D-154).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(34);

\set h '''f7000000-0000-4000-8000-000000000088'''
-- Lo que ya había en la base no cuenta.
select public.avisar_administradores();
delete from public.correo_outbox;

-- El correo de headhunting que espera a esa persona: "momento:mensaje".
create function pruebas.aviso_de(p_id uuid) returns text language sql as $$
  select coalesce(string_agg((c.datos ->> 'momento') || ':' || coalesce(c.datos ->> 'mensaje', '-'), ' | '), '')
    from public.correo_outbox c where c.perfil_id = p_id and c.tipo = 'headhunting' and c.estado = 'pendiente';
$$;
create function pruebas.pendientes_de(p_id uuid) returns text language sql as $$
  select coalesce(string_agg(n ->> 'tipo', ',' order by n ->> 'tipo'), '')
    from public.correo_outbox c, jsonb_array_elements(c.datos -> 'nuevas') n
   where c.perfil_id = p_id and c.tipo = 'pendientes_admin' and c.estado = 'pendiente';
$$;
-- Mueve la solicitud de la prueba y devuelve la pista.
create function pruebas.mover(p_de text, p_a text, p_resultado text default null, p_nota text default null, p_mensaje text default null)
returns text language sql as $$
  select pruebas.pista(format('select public.mover_headhunting(%L, %L, %L, %L, %L, %L)',
    'f7000000-0000-4000-8000-000000000088', p_de, p_a, p_resultado, p_nota, p_mensaje));
$$;
grant execute on function pruebas.mover(text, text, text, text, text) to authenticated;

select pruebas.entrar_como(:'encargada', 'empresa');
insert into public.headhunting_solicitudes (id, organizacion_id, sucursal_id, puesto, sector, detalles)
values (:h, :org, :neza, 'Directora Pgtap', 'salud', 'Con experiencia en hospitales.');
select pruebas.salir();

-- Permisos ------------------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.headhunting_seguimiento'::regclass), 'con RLS');
select ok(not has_table_privilege('authenticated', 'public.headhunting_seguimiento', 'insert, update, delete')
      and not has_table_privilege('service_role', 'public.headhunting_seguimiento', 'select'), 'solo se escribe con las funciones');
select ok(not has_function_privilege('anon', 'public.lista_headhunting()', 'execute')
      and not has_function_privilege('anon', 'public.ver_headhunting(uuid)', 'execute')
      and not has_function_privilege('authenticated', 'privado.headhunting_por_atender()', 'execute'), 'sin sesión, nada');

select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select isnt(pruebas.pista('select * from public.lista_headhunting()'), 'bien', 'sin segundo factor no se ve la lista');
select isnt(pruebas.mover('recibida', 'en_busqueda'), 'bien', 'ni se mueve');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select isnt(pruebas.pista('select * from public.lista_headhunting()'), 'bien', 'la empresa no ve la lista');
select isnt(pruebas.pista(format('select public.ver_headhunting(%L)', :h)), 'bien', 'ni el detalle del panel');
select isnt(pruebas.mover('recibida', 'en_busqueda'), 'bien', 'ni la mueve');
select isnt(pruebas.pista(format('select public.anotar_headhunting(%L, %L)', :h, 'Hola')), 'bien', 'ni la anota');
select pruebas.salir();

-- Una nueva -----------------------------------------------------------------------------------------
select public.avisar_administradores();
select is(pruebas.pendientes_de(:'admin'), 'headhunting', 'les llega a los administradores');
delete from public.correo_outbox;

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select estado || ':' || espera from public.lista_headhunting() where id = :h), 'recibida:headhunting', 'espera respuesta');
select is(pruebas.mover('recibida', 'terna_lista'), 'transicion_invalida', 'no se salta la búsqueda');
select is(pruebas.mover('recibida', 'cancelada', null, null, '  '), 'falta_motivo', 'cancelar pide el motivo');
select is(pruebas.mover('recibida', 'en_busqueda', null, 'Nota secreta', 'Ya vamos'), 'bien', 'empieza la búsqueda');
select is(pruebas.mover('recibida', 'en_busqueda'), 'transicion_invalida', 'dos administradores no la mueven dos veces');
select is((select espera from public.lista_headhunting() where id = :h), null, 'ya no espera');
select is(pruebas.mover('en_busqueda', 'terna_lista'), 'terna_vacia', 'no se manda una terna vacía');
select isnt(pruebas.mover('en_busqueda', 'cerrada'), 'bien', 'cerrar pide el resultado');
select pruebas.salir();

select is(pruebas.aviso_de(:'duena') || '/' || pruebas.aviso_de(:'encargada'), 'en_busqueda:Ya vamos/en_busqueda:Ya vamos',
  'avisa al dueño y al encargado de la sucursal');
select is(pruebas.aviso_de(:'reclutador') || pruebas.aviso_de(:'ajena'), '', 'a nadie más');
select is((select count(*)::int from public.correo_outbox where datos::text like '%secreta%'), 0, 'la nota interna no sale en ningún correo');
select is((select detalle::text from public.auditoria where accion = 'headhunting.mover' and recurso_id = :h), '{"a": "en_busqueda"}',
  'la bitácora no guarda la nota ni el mensaje');
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.headhunting_seguimiento), 0, 'la empresa no lee las notas');
select pruebas.salir();

-- La terna ------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
insert into public.headhunting_ternas (solicitud_id, posicion, nombre, resumen) values
  (:h, 1, 'Persona Uno', 'Diez años de experiencia.'), (:h, 2, 'Persona Dos', 'Cinco años de experiencia.');
select is(pruebas.mover('en_busqueda', 'terna_lista'), 'bien', 'manda la terna');
select pruebas.salir();
select is(pruebas.aviso_de(:'duena'), 'terna_lista:-', 'solo queda el último aviso');

update public.headhunting_ternas set respuesta = 'no_interesa' where solicitud_id = :h and posicion = 1;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select espera from public.lista_headhunting() where id = :h), null, 'falta que conteste a la otra persona');
select pruebas.salir();
update public.headhunting_ternas set respuesta = 'interesa' where solicitud_id = :h and posicion = 2;
delete from public.correo_outbox;
select public.avisar_administradores();
select is(pruebas.pendientes_de(:'admin'), 'terna_contestada', 'contestó: regresa a los administradores');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.mover('terna_lista', 'cerrada', 'ganada', 'Entró en enero'), 'bien', 'se cierra');
select is(pruebas.pista(format('select public.anotar_headhunting(%L, %L)', :h, 'Otra nota')), 'bien', 'se anota');
select is((select string_agg(coalesce(x ->> 'estado', 'nota') || coalesce(':' || (x ->> 'resultado'), ''), ',')
             from jsonb_array_elements(public.ver_headhunting(:h) -> 'seguimiento') x),
  'nota,cerrada:ganada,terna_lista,en_busqueda', 'el historial va de lo nuevo a lo viejo');
select is(pruebas.mover('cerrada', 'en_busqueda'), 'bien', 'se puede volver a buscar');
select pruebas.salir();
select is(pruebas.aviso_de(:'duena'), 'otra_vez:-', 'y lo dice distinto');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select pruebas.mover('en_busqueda', 'terna_lista');
select is((select espera from public.lista_headhunting() where id = :h), null, 'la segunda terna no arrastra respuestas');
select pruebas.salir();

-- Lo que ya avisaba el correo de pendientes sigue ahí (D-145).
select ok((select prosrc from pg_proc where oid = 'privado.pendientes_admin()'::regprocedure) ~ 'respuesta_reporte',
  'las respuestas a reportes se siguen avisando');

select * from finish();
rollback;
