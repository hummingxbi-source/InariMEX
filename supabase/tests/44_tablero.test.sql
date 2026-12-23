-- Parte C · tablero (RF-80, D-094). Hay datos de ejemplo en la base: se miden diferencias.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(17);
delete from public.config where clave like 'metas.%';

create function pruebas.tablero(clave text) returns text language sql as $$ select public.tablero_admin() #>> string_to_array(clave, '.') $$;
create function pruebas.como_admin(clave text) returns text language plpgsql as $$
declare r text;
begin
  perform pruebas.entrar_como((select id from auth.users where email = 'fase0-admin@pgtap.test'), 'admin', 'aal2');
  r := public.tablero_admin() #>> string_to_array(clave, '.');
  perform pruebas.salir();
  return r;
end $$;
grant execute on function pruebas.tablero to authenticated;

select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.pista('select public.tablero_admin()'), 'sin_permiso', 'una empresa no ve el tablero');
select is(pruebas.pista('select public.poner_metas(5, 5)'), 'sin_permiso', 'ni cambia las metas');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista('select public.tablero_admin()'), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();

-- Candidatos ------------------------------------------------------------------------------------------
update auth.users set email_confirmed_at = now() where id in (:'ana', :'bety');
update public.perfiles set creado_en = now() where id in (:'ana', :'bety');
select pruebas.como_admin('candidatos')::int as candidatos, pruebas.como_admin('dias.29.candidatos')::int as hoy \gset
update public.perfiles set estado = 'suspendido' where id = :'ana';
select is(pruebas.como_admin('candidatos')::int, :candidatos - 1, 'una cuenta suspendida no cuenta');
update auth.users set email_confirmed_at = null where id = :'bety';
select is(pruebas.como_admin('candidatos')::int, :candidatos - 2, 'ni una sin confirmar su correo');
select is(pruebas.como_admin('dias.29.candidatos')::int, :hoy - 2, 'y tampoco en los registros del día');
select is(pruebas.como_admin('dias.29.dia')::date, (now() at time zone 'America/Mexico_City')::date, 'el último día es hoy en México');
select is(jsonb_array_length(pruebas.como_admin('dias')::jsonb), 30, 'son 30 días, también los vacíos');

-- Empresas activas y vacantes -------------------------------------------------------------------------
update public.vacantes set estado = 'publicada', vence_en = now() + interval '5 days' where id in (:v_neza, :v_metepec);
update public.organizaciones set estado_verificacion = 'verificada' where id = :org;
select pruebas.como_admin('empresas_activas')::int as activas,
       (select sum(value::int) from jsonb_each_text(pruebas.como_admin('vacantes_por_sector')::jsonb))::int as visibles \gset
update public.vacantes set vence_en = now() - interval '1 minute' where id = :v_neza;
select is((select sum(value::int) from jsonb_each_text(pruebas.como_admin('vacantes_por_sector')::jsonb))::int, :visibles - 1, 'una vencida no cuenta');
select is(pruebas.como_admin('empresas_activas')::int, :activas, 'con otra vacante a la vista sigue activa');
update public.organizaciones set estado_seguridad = 'pausada' where id = :org;
select is(pruebas.como_admin('empresas_activas')::int, :activas - 1, 'en pausa, sus vacantes no se ven: no está activa');

-- Metas -----------------------------------------------------------------------------------------------
select is(pruebas.como_admin('meta_empresas') || '/' || pruebas.como_admin('meta_candidatos'), '3/50', 'empiezan en las del piloto');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista('select public.poner_metas(0, 50)'), 'meta_invalida', 'una meta es de al menos 1');
select public.poner_metas(3, 80);
select public.poner_metas(3, 90);
select public.poner_metas(3, 90);
select pruebas.salir();
select is(pruebas.como_admin('meta_empresas') || '/' || pruebas.como_admin('meta_candidatos'), '3/90', 'se cambian');
select is((select count(*)::int from public.config where clave = 'metas.empresas_activas'), 0, 'la que no cambió no se toca');
select is((select string_agg(accion, ' ' order by id) from public.auditoria where actor_id = :'admin' and recurso_id = 'metas.candidatos'),
  'config.crear config.editar', 'y la bitácora solo anota los cambios de verdad');
select ok(not has_function_privilege('anon', 'public.tablero_admin()', 'execute'), 'el visitante no');
select * from finish();
rollback;
