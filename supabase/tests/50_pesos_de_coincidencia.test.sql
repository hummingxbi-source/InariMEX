-- Parte C · pesos de la coincidencia (RF-34, D-107).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(19);
delete from public.config where clave = 'coincidencia.pesos';

select pruebas.crear_usuario('pesos-cand@pgtap.test', 'candidato') as cand \gset
select pruebas.crear_usuario('pesos-emp@pgtap.test', 'empresa') as emp \gset
select pruebas.crear_usuario('pesos-admin@pgtap.test', 'admin') as admin \gset

-- Otro municipio (mitad), otro turno (nada) y sueldo 50 % arriba (nada); lo demás lo cumple.
insert into public.candidatos (perfil_id, municipio, sector, sueldo_min, turnos)
values (:'cand', 'Metepec', 'salud', 18000, '{nocturno}');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
values ('cccccccc-0000-4000-8000-000000000050', 'Clínica Pesos Ficticia', 'pyme', 'salud', 'Toluca', 'verificada');
insert into public.vacantes (
  id, organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, municipio,
  estado, publicada_en, vence_en
) values
  ('dddddddd-0000-4000-8000-000000000050', 'cccccccc-0000-4000-8000-000000000050', 'Vacante pesos',
   'salud', repeat('Descripción de prueba. ', 3), 10000, 12000, 'matutino', 'planta', 'Toluca',
   'publicada', now() - interval '1 day', null);
create function pruebas.coincide() returns int language sql as $$
  select privado.calcular_coincidencia(
    (select id from auth.users where email = 'pesos-cand@pgtap.test'), 'dddddddd-0000-4000-8000-000000000050')::int
$$;

-- Quién ------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'emp', 'empresa', 'aal2');
select is(pruebas.pista('select public.poner_pesos_coincidencia(100, 0, 0, 0, 0, 0)'), 'sin_permiso', 'una empresa no los cambia');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista('select public.poner_pesos_coincidencia(100, 0, 0, 0, 0, 0)'), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();
select pruebas.entrar_como(:'cand', 'candidato');
select is(
  public.pesos_coincidencia(),
  '{"zona": 25, "turno": 20, "sueldo": 20, "habilidades": 20, "experiencia": 10, "escolaridad": 5}'::jsonb,
  'un candidato los lee, y empiezan en los de RF-34'
);
select pruebas.salir();
select ok(not has_function_privilege('anon', 'public.pesos_coincidencia()', 'execute'), 'el visitante no');
select ok(not has_function_privilege('authenticated', 'privado.calcular_coincidencia(uuid, uuid)', 'execute'), 'la coincidencia sigue sin exponerse');

-- Cálculo ----------------------------------------------------------------------------------------------
select is(pruebas.coincide(), 48, 'con los pesos de inicio no cambia nada: 12.5 + 20 + 10 + 5 = 48');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select lives_ok('select public.poner_pesos_coincidencia(25, 20, 20, 20, 10, 5)', 'guardar los mismos se puede');
select pruebas.salir();
select is((select count(*)::int from public.config where clave = 'coincidencia.pesos'), 0, 'pero no toca nada');

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista('select public.poner_pesos_coincidencia(25, 20, 20, 20, 10, 4)'), 'pesos_invalidos', 'si suman 99, no');
select is(pruebas.pista('select public.poner_pesos_coincidencia(120, -20, 0, 0, 0, 0)'), 'pesos_invalidos', 'negativos, no');
select is(pruebas.pista('select public.poner_pesos_coincidencia(100, 0, 0, 0, 0, null)'), 'pesos_invalidos', 'vacíos, no');
select public.poner_pesos_coincidencia(60, 20, 20, 0, 0, 0);
select pruebas.salir();
select is(pruebas.coincide(), 30, 'con otros pesos, otro porcentaje: 60 a la mitad');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.poner_pesos_coincidencia(0, 0, 0, 100, 0, 0);
select pruebas.salir();
select is(pruebas.coincide(), 100, 'un peso en 0 deja de contar');
select is((select string_agg(accion, ' ' order by id) from public.auditoria where actor_id = :'admin' and recurso_id = 'coincidencia.pesos'),
  'config.crear config.editar', 'la bitácora anota los dos cambios');

-- Algo inválido escrito directo en config no rompe las postulaciones -------------------------------------
update public.config set valor = '{"zona": 90}' where clave = 'coincidencia.pesos';
select is(pruebas.coincide(), 48, 'incompletos: valen los de inicio');
update public.config set valor = '"hola"' where clave = 'coincidencia.pesos';
select is(pruebas.coincide(), 48, 'un texto: valen los de inicio');
update public.config set valor = '{"zona": "25", "turno": 20, "sueldo": 20, "habilidades": 20, "experiencia": 10, "escolaridad": 5}' where clave = 'coincidencia.pesos';
select ok(not privado.pesos_validos((select valor from public.config where clave = 'coincidencia.pesos')), 'un número escrito como texto no vale');
select ok(not privado.pesos_validos('{"zona": 24.5, "turno": 20.5, "sueldo": 20, "habilidades": 20, "experiencia": 10, "escolaridad": 5}'), 'ni con decimales');
select ok(not privado.pesos_validos(null), 'ni nulo');
select * from finish();
rollback;
