-- Parte A · comprar y descargar el CV en PDF (RF-13, RN-02, D-185).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(42);

delete from public.config where clave like 'cv.%';
\set huella_1 '''1111111111111111111111111111111111111111111111111111111111111111'''
\set huella_2 '''2222222222222222222222222222222222222222222222222222222222222222'''

-- Comprar.
select pruebas.entrar_como(:'ana', 'candidato');
select is((select centavos || '|' || dias from public.precio_del_cv()), '4900|30', 'cuesta $49 y dura 30 días');
select is(pruebas.pista(format('select public.comprar_cv(%L, %L, null, %L, 100)', 'clasico', '{"nombre":"Ana"}', :huella_1)),
  'precio_cambio', 'el precio no lo pone quien compra');
select public.comprar_cv('clasico', '{"nombre":"Ana"}', 'data:image/webp;base64,AAAA', :huella_1, 4900) as c1 \gset
select is((select estado || '|' || monto_centavos || '|' || origen from public.cv_compras where id = :'c1'),
  'pendiente|4900|pago', 'queda pendiente: todavía no pagó');
select is(public.comprar_cv('clasico', '{"nombre":"Ana"}', 'data:image/webp;base64,AAAA', :huella_1, 4900), :'c1'::uuid,
  'tocar dos veces no abre otro cobro');
select is((select count(*)::int from public.cv_versiones), 1, 'ni guarda otra copia');

-- Quien compra no puede decir que pagó, ni cambiar lo que compró.
select is(pruebas.pista(format('update public.cv_compras set estado = %L where id = %L', 'pagada', :'c1')), '42501', 'no cambia el estado');
select is(pruebas.pista(format('update public.cv_versiones set contenido = %L', '{}')), '42501', 'ni el contenido');
select is(pruebas.pista(format('delete from public.cv_compras where id = %L', :'c1')), '42501', 'ni borra la compra');
select is(pruebas.pista(format('insert into public.cv_compras (candidato_id, version_id, monto_centavos) select candidato_id, id, 0 from public.cv_versiones')),
  '42501', 'ni se hace una');
select is(pruebas.pista(format('select public.confirmar_compra_cv(%L, %L, 4900)', :'c1', 'pagada')), '42501', 'ni se confirma solo');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.confirmar_compra_cv(uuid, text, integer, uuid)', 'execute'), 'tampoco un visitante');
select ok(has_function_privilege('service_role', 'public.confirmar_compra_cv(uuid, text, integer, uuid)', 'execute'), 'solo el servidor');
select ok(not has_function_privilege('anon', 'public.comprar_cv(text, jsonb, text, text, integer)', 'execute'), 'sin cuenta no se compra');

-- Lo que contesta la pasarela.
select is(public.confirmar_compra_cv(gen_random_uuid(), 'pagada', 4900), 'no_existe', 'una compra que no existe');
select is(pruebas.pista(format('select public.confirmar_compra_cv(%L, %L, 4900)', :'c1', 'quiza')), 'resultado_invalido', 'un resultado raro');
select is(pruebas.pista(format('select public.confirmar_compra_cv(%L, %L, 100)', :'c1', 'pagada')), 'monto_distinto', 'cobró otra cantidad');
select is(pruebas.pista(format('select public.confirmar_compra_cv(%L, %L)', :'c1', 'pagada')), 'monto_distinto', 'o no dijo cuánto');
select is(public.confirmar_compra_cv(:'c1', 'rechazada'), 'hecho', 'la tarjeta no pasó');
select is(public.confirmar_compra_cv(:'c1', 'rechazada'), 'repetida', 'el mismo aviso dos veces');
select is((select pagada_en from public.cv_compras where id = :'c1'), null, 'sin fecha de pago');
select gen_random_uuid() as pago \gset
select is(public.confirmar_compra_cv(:'c1', 'pagada', 4900, :'pago'), 'hecho', 'pero pasó con otra tarjeta');
select is((select estado || '|' || (vigente_hasta - pagada_en) || '|' || (pago_id = :'pago') from public.cv_compras where id = :'c1'),
  'pagada|30 days|true', 'pagada, por 30 días');
update public.cv_compras set vigente_hasta = vigente_hasta - interval '1 day' where id = :'c1';
select is(public.confirmar_compra_cv(:'c1', 'pagada', 4900), 'repetida', 'el aviso repetido no cambia nada');
select is(public.confirmar_compra_cv(:'c1', 'rechazada'), 'repetida', 'ni uno que llega tarde');
select ok((select estado = 'pagada' and vigente_hasta < now() + interval '30 days' from public.cv_compras where id = :'c1'),
  'ni alarga los días');

-- Lo pagado, la versión nueva y lo vencido.
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.comprar_cv('clasico', '{"nombre":"Ana"}', null, :huella_1, 4900), :'c1'::uuid, 'lo ya pagado no se vuelve a cobrar');
select public.comprar_cv('moderno', '{"nombre":"Ana"}', null, :huella_2, 4900) as c2 \gset
select isnt(:'c2'::uuid, :'c1'::uuid, 'otro diseño es otra compra');
select pruebas.salir();
update public.cv_compras set pagada_en = now() - interval '31 days', vigente_hasta = now() - interval '1 day' where id = :'c1';
select pruebas.entrar_como(:'ana', 'candidato');
select isnt(public.comprar_cv('clasico', '{"nombre":"Ana"}', null, :huella_1, 4900), :'c1'::uuid, 'al vencer se compra otra vez');
select pruebas.salir();

-- De quién es.
select pruebas.entrar_como(:'bety', 'candidato');
select is((select count(*)::int from public.cv_compras) + (select count(*)::int from public.cv_versiones), 0, 'otra candidata no ve nada de Ana');
select isnt(public.comprar_cv('clasico', '{"nombre":"Bety"}', null, :huella_1, 4900), :'c1'::uuid, 'ni con la misma huella toca lo de Ana');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.cv_compras) + (select count(*)::int from public.cv_versiones), 0, 'una empresa tampoco');
select is((select count(*)::int from public.precio_del_cv()), 0, 'ni tiene precio');
select is(pruebas.pista(format('select public.comprar_cv(%L, %L, null, %L, 4900)', 'clasico', '{}', :huella_2)), 'sin_permiso', 'ni puede comprar');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.cv_compras where candidato_id = :'ana'), 3, 'un administrador las ve');
select pruebas.salir();

-- Gratis para quien fue contratado: apagado mientras Luis no diga.
set local session_replication_role = replica; -- el camino completo hasta contratar se prueba en otras
update public.postulaciones set estado = 'contratado' where id = :'p_ana';
set local session_replication_role = origin;
select pruebas.entrar_como(:'ana', 'candidato');
select is((select centavos from public.precio_del_cv()), 4900, 'apagado, también paga quien fue contratada');
select pruebas.salir();
insert into public.config (clave, valor, descripcion) values
  ('cv.gratis_al_contratado', '1', 'prueba'), ('cv.precio_centavos', '5900', 'prueba');
select pruebas.entrar_como(:'bety', 'candidato');
select is((select centavos from public.precio_del_cv()), 5900, 'el precio se cambia sin programar');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is((select centavos from public.precio_del_cv()), 0, 'prendido, a Ana no le cuesta');
select public.comprar_cv('compacto', '{"nombre":"Ana"}', null, repeat('3', 64), 0) as c3 \gset
select is((select estado || '|' || origen || '|' || monto_centavos from public.cv_compras where id = :'c3'),
  'pagada|contratado|0', 'y ya la puede descargar');
select is((select centavos from public.precio_del_cv()), 5900, 'una por contratación');
select pruebas.salir();

-- Un programa que compra sin parar.
insert into public.cv_versiones (candidato_id, huella, diseno, contenido)
select :'bety', lpad(n::text, 64, '0'), 'clasico', '{}' from generate_series(1, 19) n;
insert into public.cv_compras (candidato_id, version_id, monto_centavos)
select candidato_id, id, 4900 from public.cv_versiones where candidato_id = :'bety' and huella like '000%';
select pruebas.entrar_como(:'bety', 'candidato');
select is(pruebas.pista(format('select public.comprar_cv(%L, %L, null, %L, 5900)', 'clasico', '{}', :huella_2)), 'demasiadas', 'tiene un tope al día');
select pruebas.salir();

-- Al borrar la cuenta se va todo.
delete from auth.users where id = :'bety';
select is((select count(*)::int from public.cv_compras where candidato_id = :'bety'), 0, 'sus compras');
select is((select count(*)::int from public.cv_versiones where candidato_id = :'bety'), 0, 'y sus copias');

select * from finish();
rollback;
