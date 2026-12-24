-- Parte C · correos que rebotan (RF-60, D-122).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(17);
delete from public.correo_outbox where true;
delete from public.avisos where true;

-- Un correo que sí salió y después rebotó
select privado.encolar_correo('cuenta_cambiada', :'ana', null, '{"que": "activo", "motivo": "x"}');
update public.correo_outbox set estado = 'enviado', proveedor_id = 'prov-1', terminado_en = now();
set local role service_role;
select public.correo_rebotado('prov-1', 'Fase0-Ana@pgtap.test', 'rebote');
select public.correo_rebotado('prov-1', 'fase0-ana@pgtap.test', 'rebote');
reset role;
select is((select estado || ':' || ultimo_error from public.correo_outbox), 'fallido:rebote', 'el correo queda como fallido');
select is((select count(*)::int from public.correos_bloqueados), 1, 'si el aviso se repite no hace nada');
select ok((select bool_and(b::text not like '%ana%') from public.correos_bloqueados b), 'no guarda la dirección');
select is((select string_agg(tipo || ':' || (datos ->> 'motivo'), ',') from public.avisos where perfil_id = :'ana' and tipo = 'correo_no_llega'),
  'correo_no_llega:rebote', 'Ana se entera una vez, en la app');
select is((select count(*)::int from public.auditoria where accion = 'cuenta.correo_no_llega' and recurso_id = :'ana'), 1, 'queda en la bitácora');

-- Ya no se le escribe; a los demás sí
delete from public.correo_outbox where true;
select privado.encolar_correo('cuenta_cambiada', :'ana', null, '{"que": "activo", "motivo": "x"}');
select privado.encolar_correo('acceso_cambiado', null, 'FASE0-ana@pgtap.test', '{"que": "correo"}');
select privado.encolar_correo('cuenta_cambiada', :'bety', null, '{"que": "activo", "motivo": "x"}');
select is((select string_agg(correo, ',') from public.tomar_correos(10)), 'fase0-bety@pgtap.test', 'solo sale el de Bety');
select is((select count(*)::int from public.correo_outbox where ultimo_error = 'direccion_bloqueada'), 2, 'los de Ana quedan como fallidos');

-- Cada quien ve y arregla lo suyo
select pruebas.entrar_como(:'bety', 'candidato');
select is(public.mi_correo_no_llega(), null, 'Bety no tiene problema');
select public.volver_a_escribirme();
select pruebas.salir();
select is((select count(*)::int from public.correos_bloqueados), 1, 'Bety no desbloquea a Ana');
select pruebas.entrar_como(:'ana', 'candidato');
select is(public.mi_correo_no_llega(), 'rebote', 'Ana ve el motivo');
select throws_ok('select * from public.correos_bloqueados', '42501', null, 'nadie lee la tabla');
select throws_ok($$ select public.correo_rebotado('x', 'fase0-bety@pgtap.test', 'rebote') $$, '42501', null, 'nadie bloquea a otra persona');
select public.volver_a_escribirme();
select is(public.mi_correo_no_llega(), null, 'Ana pide volver a intentar');
select pruebas.salir();
delete from public.correo_outbox where true;
select privado.encolar_correo('cuenta_cambiada', :'ana', null, '{"que": "activo", "motivo": "x"}');
select is((select count(*)::int from public.tomar_correos(10)), 1, 'y se le vuelve a escribir');

-- Sin cuenta también se bloquea; al borrar la cuenta se olvida
select public.correo_rebotado('prov-9', 'nadie@pgtap.test', 'queja');
select is((select motivo from public.correos_bloqueados), 'queja', 'alguien sin cuenta también cuenta');
select public.correo_rebotado('prov-8', 'fase0-bety@pgtap.test', 'rebote');
delete from auth.users where id = :'bety';
select is((select count(*)::int from public.correos_bloqueados), 1, 'con la cuenta se va su huella');
update public.correos_bloqueados set creado_en = now() - interval '13 months';
select public.tomar_correos(1);
select is((select count(*)::int from public.correos_bloqueados), 0, 'al año se olvida');

select * from finish();
rollback;
