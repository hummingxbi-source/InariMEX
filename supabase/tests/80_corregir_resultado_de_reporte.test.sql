-- Parte C · corregir el resultado de un reporte ya cerrado (D-146).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(21);

create function pruebas.corregir(id uuid, procede boolean, nota text default 'Mandó su contrato', mensaje text default null)
returns text language sql as $$
  select pruebas.pista(format('select public.corregir_reporte(%L, %L, %L, %L)', id, procede, nota, mensaje))
$$;
grant execute on function pruebas.corregir to authenticated;

select pruebas.entrar_como(:'ana', 'candidato');
select public.reportar('vacante', :v_neza, 'oferta_falsa', 'Creo que la oferta es falsa');
select pruebas.salir();
select id as rep from public.reportes where reporta_id = :'ana' \gset

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.corregir(:'rep', false), 'transicion_invalida', 'uno abierto no se corrige: se cierra');
select public.resolver_reporte(:'rep', true, 'Primera decisión');
select is(public.ver_reporte(:'rep') -> 'correcciones', '[]'::jsonb, 'sin cambios todavía');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.reportes_de_mi_empresa() where id = :'rep'), 1, 'la empresa lo ve en Seguridad');
select is(pruebas.corregir(:'rep', false), 'sin_permiso', 'pero no se lo quita');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin');
select is(pruebas.corregir(:'rep', false), 'sin_permiso', 'ni un administrador sin segundo factor');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.corregir_reporte(uuid, boolean, text, text)', 'execute'), 'ni alguien sin cuenta');
select ok(not has_table_privilege('authenticated', 'public.reporte_correcciones', 'select')
  and not has_table_privilege('authenticated', 'public.reporte_correcciones', 'insert'), 'nadie toca la tabla directo');

select count(*) as correos from public.correo_outbox where tipo = 'reporte_resuelto' \gset
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.corregir(:'rep', true), 'transicion_invalida', 'no se corrige a lo mismo');
select is(pruebas.corregir(:'rep', false, ' '), 'falta_motivo', 'pide una nota');
select is(pruebas.corregir(:'rep', false), 'bien', 'cambia el resultado');
select is(public.ver_reporte(:'rep') ->> 'estado', 'no_procede', 'queda como no procede');
select is(public.ver_reporte(:'rep') ->> 'nota', 'Primera decisión', 'y conserva lo que se decidió primero');
select is(public.ver_reporte(:'rep') #>> '{correcciones,0,nota}', 'Mandó su contrato', 'con la nota del cambio');
select pruebas.salir();
select is((select count(*) from public.correo_outbox where tipo = 'reporte_resuelto'), :correos::bigint, 'sin mensaje no hay correo');
select is((select relato from public.reportes where id = :'rep'), 'Creo que la oferta es falsa', 'lo que contó quien reportó no cambia');
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.reportes_de_mi_empresa() where id = :'rep'), 0, 'deja de salirle a la empresa');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.corregir(:'rep', true, 'Me equivoqué', 'Lo revisamos otra vez'), 'bien', 'si se equivocó, lo regresa');
select is((select string_agg(e ->> 'estado', ' ' order by n) from jsonb_array_elements(public.ver_reporte(:'rep') -> 'correcciones') with ordinality t(e, n)),
  'no_procede procede', 'el historial queda en orden');
select pruebas.salir();
select is((select array_agg(c.perfil_id order by c.perfil_id) from public.correo_outbox c where c.tipo = 'reporte_resuelto'
    and c.datos ->> 'mensaje' = 'Lo revisamos otra vez'),
  (select array_agg(x order by x) from unnest(array[:'duena', :'encargada']::uuid[]) x), 'el mensaje llega a la dueña y a la encargada');
select ok(not exists (select 1 from public.correo_outbox c where c.tipo = 'reporte_resuelto'
  and (c.datos::text like '%' || :'ana' || '%' or c.datos::text like '%Me equivoqué%')), 'sin quién reportó ni la nota interna');
select is((select string_agg(accion || ':' || (detalle ->> 'estado'), ' ' order by id) from public.auditoria where recurso_id = :'rep' and accion = 'reporte.corregir'),
  'reporte.corregir:no_procede reporte.corregir:procede', 'cada cambio queda en la bitácora, sin la nota');
select * from finish();
rollback;
