-- "No disponible por ahora" (D-136): qué cuenta como pausa y qué no, y quién lo puede preguntar.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(14);

create function pruebas.en_pausa(p_vacante uuid) returns boolean language plpgsql as $$
declare r boolean;
begin
  perform pruebas.entrar_como((select id from auth.users where email = 'fase0-bety@pgtap.test'), 'candidato');
  r := public.vacante_en_pausa(p_vacante);
  perform pruebas.salir();
  return r;
end;
$$;

select ok(not pruebas.en_pausa(:v_neza), 'publicada: no está en pausa');
select ok(not pruebas.en_pausa(gen_random_uuid()), 'una que no existe, tampoco');

update public.vacantes set estado = 'pausada' where id = :v_neza;
select ok(pruebas.en_pausa(:v_neza), 'la pausó la empresa');
update public.vacantes set vence_en = now() - interval '1 hour' where id = :v_neza;
select ok(not pruebas.en_pausa(:v_neza), 'en pausa pero ya venció: terminó');
update public.vacantes set estado = 'cerrada' where id = :v_neza;
select ok(not pruebas.en_pausa(:v_neza), 'cerrada: terminó');

-- Por un reporte: la vacante, su sucursal o toda la empresa.
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('vacante', :v_metepec, 'pausada', 'Engaño');
select pruebas.salir();
select ok(pruebas.en_pausa(:v_metepec), 'pausada por un reporte');
update public.vacantes set vence_en = now() - interval '1 hour' where id = :v_metepec;
select ok(pruebas.en_pausa(:v_metepec), 'por un reporte recupera sus días: sigue en pausa aunque pase la fecha');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('vacante', :v_metepec, 'normal');
select public.cambiar_seguridad('organizacion', :org, 'pausada', 'Peligro');
select pruebas.salir();
select ok(pruebas.en_pausa(:v_metepec), 'la empresa completa en pausa');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('organizacion', :org, 'suspendida', 'Fraude');
select pruebas.salir();
select ok(not pruebas.en_pausa(:v_metepec), 'empresa suspendida: ya no se promete que vuelva');

update public.organizacion_plan set estado = 'vencido' where organizacion_id = :otra;
select ok(pruebas.en_pausa(:v_ajena), 'plan vencido: se ve como cualquier pausa');
update public.sucursales set estado = 'cerrada' where organizacion_id = :otra;
select ok(not pruebas.en_pausa(:v_ajena), 'sucursal cerrada: terminó');

-- Quién pregunta.
update public.sucursales set estado = 'activa' where organizacion_id = :otra;
select pruebas.entrar_como(:'duena', 'empresa');
select ok(not public.vacante_en_pausa(:v_ajena), 'una empresa no pregunta por las vacantes de otra');
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.vacante_en_pausa(uuid)', 'execute'), 'sin sesión no se puede preguntar');

select pruebas.entrar_como(:'bety', 'candidato');
select is((select count(*)::int from public.vacantes where id = :v_ajena), 0, 'saber que está en pausa no deja leerla');
select pruebas.salir();

select * from finish();
rollback;
