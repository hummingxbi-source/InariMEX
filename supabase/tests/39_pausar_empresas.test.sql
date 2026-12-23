-- Parte C · pausar empresas y administradores dados de baja (D-088).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(14);

create function pruebas.avisados() returns text language sql security definer as $$
  select coalesce(string_agg(split_part(u.email, '@', 1) || ':' || (c.datos ->> 'que') || ':' || (c.datos ->> 'estado'), ',' order by u.email), '')
    from public.correo_outbox c join auth.users u on u.id = c.perfil_id
   where c.tipo = 'seguridad_cambiada' and c.estado = 'pendiente' and u.email like '%@pgtap.test'
$$;

-- Avisos --------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format($$ select public.cambiar_seguridad('organizacion', %L, 'pausada', ' ') $$, :org)), 'falta_motivo', 'pausar pide motivo');
select public.cambiar_seguridad('organizacion', :org, 'pausada', 'Dos reportes');
select pruebas.salir();
select is(pruebas.avisados(), 'fase0-duena:empresa:pausada,fase0-encargada:empresa:pausada', 'avisa a dueños y encargados, no a reclutadores');
select is((select datos ->> 'motivo' from public.correo_outbox where perfil_id = :'duena' and tipo = 'seguridad_cambiada'),
  'Dos reportes', 'con el motivo');
select is((select count(*)::int from public.avisos where perfil_id = :'duena' and tipo = 'seguridad_cambiada'), 1, 'también en la app');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista(format($$ select public.cambiar_seguridad('organizacion', %L, 'pausada', 'x') $$, :org)), 'transicion_invalida', 'no se pausa dos veces');
select public.cambiar_seguridad('organizacion', :org, 'normal');
select pruebas.salir();
select is(pruebas.avisados(), 'fase0-duena:empresa:normal,fase0-encargada:empresa:normal', 'si se reactiva pronto, solo llega lo último');

delete from public.correo_outbox where tipo = 'seguridad_cambiada';
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('sucursal', :metepec, 'pausada', 'Peligro');
select pruebas.salir();
select is(pruebas.avisados(), 'fase0-duena:sucursal:pausada', 'la encargada de otra sucursal no recibe aviso');
delete from public.correo_outbox where tipo = 'seguridad_cambiada';
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('vacante', :v_neza, 'pausada', 'Engaño');
select pruebas.salir();
select is(pruebas.avisados(), 'fase0-duena:vacante:pausada,fase0-encargada:vacante:pausada', 'la de esa vacante sí');

delete from public.correo_outbox where tipo = 'seguridad_cambiada';
select pruebas.entrar_como(:'duena', 'empresa');
select public.solicitar_cierre();
select pruebas.salir();
select is(pruebas.avisados(), '', 'pedir el cierre no manda aviso de pausa');

-- Administradores dados de baja, con su sesión todavía vigente -----------------------------------------
create function pruebas.sigue_siendo_admin(p_id uuid) returns boolean language plpgsql as $$
declare r boolean;
begin
  perform pruebas.entrar_como(p_id, 'admin', 'aal2');
  r := privado.es_admin();
  perform pruebas.salir();
  return r;
end;
$$;
select ok(pruebas.sigue_siendo_admin(:'admin'), 'el administrador entra');
update auth.users set banned_until = now() + interval '1 day' where id = :'admin';
select ok(not pruebas.sigue_siendo_admin(:'admin'), 'bloqueado, no');
update auth.users set banned_until = null, raw_app_meta_data = '{"rol":"empresa"}' where id = :'admin';
select ok(not pruebas.sigue_siendo_admin(:'admin'), 'sin el rol, no');
delete from auth.users where id = :'admin';
select ok(not pruebas.sigue_siendo_admin(:'admin'), 'con la cuenta borrada, no');
select ok(not pruebas.sigue_siendo_admin(:'duena'), 'una sesión que dice ser admin sin serlo, tampoco');

select * from finish();
rollback;
