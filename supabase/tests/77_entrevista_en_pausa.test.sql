-- Parte C · no acudir a una entrevista en pausa por seguridad (D-143).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(21);
delete from public.entrevistas;
delete from public.correo_outbox;
delete from public.avisos;
create function pruebas.correos(p_quien uuid) returns text language sql security definer as $$
  select coalesce(string_agg(datos ->> 'momento', ',' order by creado_en, id), '')
    from public.correo_outbox where perfil_id = p_quien and tipo = 'entrevista' and estado = 'pendiente'
$$;

select ok((select relrowsecurity from pg_class where oid = 'public.entrevista_pausas'::regclass)
      and not has_table_privilege('authenticated', 'public.entrevista_pausas', 'select, insert, update, delete')
      and not has_table_privilege('service_role', 'public.entrevista_pausas', 'select, insert, update, delete'), 'nadie toca la tabla');
select ok(not has_function_privilege('authenticated', 'privado.entrevista_en_pausa(uuid)', 'execute')
      and not has_function_privilege('service_role', 'privado.entrevista_en_pausa(uuid)', 'execute'), 'ni la función');

select pruebas.entrar_como(:'encargada', 'empresa');
select public.cambiar_estado_postulacion(:'p_ana', 'vista'), public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.agendar_entrevista(:'p_ana', 'llamada', now() + interval '3 days') as e \gset
select pruebas.salir();

-- Pausar y reactivar --------------------------------------------------------------------------------
select privado.mover_seguridad('sucursal', :metepec, 'pausada', 'Prueba');
select is(pruebas.correos(:'ana'), 'agendada', 'la pausa de otra sucursal no le toca');
select privado.mover_seguridad('sucursal', :neza, 'pausada', 'Motivo privado');
select is(pruebas.correos(:'ana'), 'en_pausa', 'al pausar, solo le llega que no acuda');
select is((select count(*)::int from public.correo_outbox where perfil_id = :'ana' and datos::text like '%Motivo%'), 0, 'sin el motivo');
select is((select string_agg(datos ->> 'momento', ',') from public.avisos where perfil_id = :'ana' and tipo = 'entrevista'), 'en_pausa', 'también en la app');
select privado.mover_seguridad('organizacion', :org, 'pausada', 'Prueba');
select is((select count(*)::int from public.correo_outbox where perfil_id = :'ana' and datos ->> 'momento' = 'en_pausa'), 1, 'otra pausa encima no repite el aviso');
select privado.mover_seguridad('sucursal', :neza, 'normal', null);
select is(pruebas.correos(:'ana'), 'en_pausa', 'quitar una de dos no la reactiva');
select privado.mover_seguridad('organizacion', :org, 'normal', null);
select is(pruebas.correos(:'ana'), 'reactivada', 'sin pausas, le avisa que sigue en pie');
select is((select count(*)::int from public.entrevista_pausas), 0, 'y no queda marcada');

-- Agendar o cambiar durante una pausa de la vacante -------------------------------------------------
delete from public.correo_outbox;
select privado.mover_seguridad('vacante', :v_neza, 'pausada', 'Prueba');
select is(pruebas.correos(:'ana'), 'en_pausa', 'la pausa de la vacante también avisa');
select pruebas.entrar_como(:'encargada', 'empresa');
select public.reprogramar_entrevista(:'e', now() + interval '5 days');
select public.agendar_entrevista(:'p_ana', 'llamada', now() + interval '6 days') as e2 \gset
select pruebas.salir();
select is(pruebas.correos(:'ana'), 'en_pausa', 'en pausa no se le invita ni se le cambia la hora');
select privado.mover_seguridad('vacante', :v_neza, 'normal', null);
select is((select string_agg(datos ->> 'momento', ',' order by datos ->> 'momento') from public.correo_outbox
            where perfil_id = :'ana' and tipo = 'entrevista' and estado = 'pendiente'), 'agendada,reactivada', 'al reactivar se entera de las dos');
select ok((select (datos ->> 'inicia_en')::timestamptz = now() + interval '5 days' from public.correo_outbox
            where datos ->> 'momento' = 'reactivada'), 'con la hora nueva');

-- Lo que no se avisa --------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select public.terminar_entrevista(:'e2', 'cancelada');
select pruebas.salir();
delete from public.correo_outbox;
select privado.mover_seguridad('organizacion', :org, 'suspendida', 'Prueba');
select is(pruebas.correos(:'ana'), 'en_pausa', 'suspender avisa solo de la que sigue viva');
select pruebas.entrar_como(:'ana', 'candidato');
select is(pruebas.pista(format($$ select public.responder_entrevista(%L, 'confirmada') $$, :'e')), 'empresa_pausada', 'en pausa no la puede confirmar');
select public.responder_entrevista(:'e', 'cancelada');
select pruebas.salir();
select is(pruebas.correos(:'ana'), '', 'si ella la cancela, ya no le llega nada');
select is((select count(*)::int from public.entrevista_pausas), 0, 'ni queda marcada');
select privado.mover_seguridad('organizacion', :org, 'normal', null);
select is(pruebas.correos(:'ana'), '', 'ni al reactivar la empresa');

alter table public.entrevistas disable trigger avisar_entrevista;
update public.entrevistas set estado = 'confirmada', inicia_en = now() - interval '1 hour' where id = :'e';
alter table public.entrevistas enable trigger avisar_entrevista;
select privado.mover_seguridad('organizacion', :org, 'pausada', 'Prueba');
select is(pruebas.correos(:'ana'), '', 'una que ya pasó no se avisa');
select is(pruebas.correos(:'encargada') || pruebas.correos(:'duena'), '', 'a la empresa le llega su propio aviso de pausa, no este');
select * from finish();
rollback;
