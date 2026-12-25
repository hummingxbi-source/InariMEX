-- La coincidencia compara el sueldo contra el mínimo del rango (RF-34, D-057, D-133).
-- Los mismos casos están en apps/web/server/dominios/candidato/servicios/coincidencia.test.ts: si
-- cambias uno, cambia el otro. Lo demás del CV cumple, así que el total es 80 + lo del sueldo.
begin;
\ir _apoyo.psql
select plan(11);
delete from public.config where clave = 'coincidencia.pesos';

select pruebas.crear_usuario('sueldo@pgtap.test', 'candidato') as cand \gset
insert into public.candidatos (perfil_id, municipio, sector, turnos) values (:'cand', 'Toluca', 'salud', '{matutino}');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
values ('cccccccc-0000-4000-8000-000000000072', 'Clínica Sueldo Ficticia', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.vacantes (id, organizacion_id, titulo, sector, turno, municipio)
values ('dddddddd-0000-4000-8000-000000000072', 'cccccccc-0000-4000-8000-000000000072', 'Vacante sueldo', 'salud', 'matutino', 'Toluca');

create function pruebas.con_sueldo(p_esperas int, p_min int, p_max int) returns int language plpgsql as $$
declare
  yo uuid := (select id from auth.users where email = 'sueldo@pgtap.test');
begin
  update public.candidatos set sueldo_min = p_esperas where perfil_id = yo;
  update public.vacantes set sueldo_min = p_min, sueldo_max = p_max where id = 'dddddddd-0000-4000-8000-000000000072';
  return privado.calcular_coincidencia(yo, 'dddddddd-0000-4000-8000-000000000072');
end;
$$;

select is(pruebas.con_sueldo(null, 10000, 12000), 100, 'no dijo cuánto espera');
select is(pruebas.con_sueldo(9000, 10000, 12000), 100, 'espera menos del mínimo');
select is(pruebas.con_sueldo(10000, 10000, 12000), 100, 'espera justo el mínimo');
select is(pruebas.con_sueldo(10625, 10000, 12000), 98, 'medio punto sube: 97.5 = 98');
select is(pruebas.con_sueldo(11000, 10000, 12000), 96, '10 % arriba del mínimo, aunque quepa en el rango');
select is(pruebas.con_sueldo(12000, 10000, 12000), 92, 'espera el máximo: antes daba 100');
select is(pruebas.con_sueldo(12500, 10000, 12000), 90, '25 % arriba: la mitad');
select is(pruebas.con_sueldo(15000, 10000, 12000), 80, '50 % arriba: ya no cuenta');
select is(pruebas.con_sueldo(30000, 10000, 12000), 80, 'ni baja de cero');
select is(pruebas.con_sueldo(25000, 10000, 30000), 80, 'inflar el máximo no da ventaja');
select is(pruebas.con_sueldo(14000, null, null), 100, 'la vacante no dice sueldo');

select * from finish();
rollback;
