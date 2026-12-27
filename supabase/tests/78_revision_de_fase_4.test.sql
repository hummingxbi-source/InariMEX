-- Parte C · lo que faltaba probar de la Fase 4 de B al revisarla (D-116, D-144): quién abre los
-- archivos de las facturas, y que retirarse y volver no altera los números.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(14);

-- Archivos de facturas ------------------------------------------------------------------------------
insert into storage.objects (bucket_id, name) values ('facturas', :org::text || '/a.pdf'), ('facturas', :org::text || '/a.xml');
create function pruebas.facturas() returns int language sql as $$
  select count(*)::int from storage.objects where bucket_id = 'facturas'
$$;
grant execute on function pruebas.facturas() to authenticated, anon;

select is((select public from storage.buckets where id = 'facturas'), false, 'el bucket es privado');
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.facturas(), 2, 'la dueña ve las de su empresa');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('facturas', '%s/b.pdf') $$, :org), '42501', null, 'pero no sube ninguna');
with cambio as (update storage.objects set name = name || '.x' where bucket_id = 'facturas' returning 1)
select is((select count(*)::int from cambio), 0, 'ni cambia las que hay');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.facturas(), 0, 'la encargada no ve ninguna');
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select is(pruebas.facturas(), 0, 'otra empresa tampoco');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.facturas(), 0, 'ni un candidato');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin');
select is(pruebas.facturas(), 0, 'ni un administrador sin segundo factor');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.facturas(), 2, 'el administrador con segundo factor, sí');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('facturas', '%s/c.pdf') $$, :org), 'y las sube');
select pruebas.salir();

-- Retirarse y volver (D-130) ------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select postulaciones as antes from public.estadisticas_de_vacante(:v_neza) \gset
select total as total_antes, respondidas as respondidas_antes from public.tasa_de_respuesta() \gset
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select public.cambiar_estado_postulacion(:'p_ana', 'retirada');
select pruebas.salir();
alter table public.postulacion_eventos disable trigger user;
update public.postulacion_eventos set creado_en = creado_en - interval '3 days' where postulacion_id = :'p_ana';
alter table public.postulacion_eventos enable trigger user;
select pruebas.entrar_como(:'ana', 'candidato');
select public.postularme(:v_neza);
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select postulaciones from public.estadisticas_de_vacante(:v_neza)), :antes, 'volver a postularse no la cuenta dos veces');
select is((select etapa_enviada from public.estadisticas_de_vacante(:v_neza)) >= 1, true, 'cuenta como nueva');
select ok((select coalesce(minutos_primera_respuesta, 0) >= 0 from public.estadisticas_de_vacante(:v_neza)), 'el tiempo de respuesta nunca es negativo');
select is((select total || '/' || respondidas from public.tasa_de_respuesta()), :total_antes || '/' || (:respondidas_antes - 1), 'la tasa espera una respuesta nueva');
select pruebas.salir();
select * from finish();
rollback;
