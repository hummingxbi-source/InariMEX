-- Parte C · lo que faltaba probar al revisar el CV, la foto y la vista previa sin cuenta (D-149).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(21);

-- 1. "Vacantes cerca de ti": el número cuenta todas, no solo las 100 más nuevas.
create function pruebas.cuenta(p_sector text, p_municipio text) returns int language sql as $$
  select coalesce(sum(total), 0)::int from public.conteo_para_visitantes()
   where sector = p_sector and municipio = p_municipio
$$;
-- Una sola empresa no puede tener tantas: el tope se apaga solo aquí y el rollback lo regresa.
alter table public.vacantes disable trigger vacantes_limite;
insert into public.vacantes (
  organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato,
  prestaciones, municipio, estado, publicada_en
)
select :org, :metepec, 'Vacante ' || n, case when n <= 2 then 'escuelas' else 'salud' end,
       repeat('Descripción de prueba. ', 3), 12000, 14000, 'matutino', 'planta', '{de_ley}',
       case when n = 1 then 'Municipio Viejo Pgtap' else 'Municipio Pgtap' end, 'publicada',
       now() + interval '1 hour' - n * case when n = 1 then interval '10 days' else interval '1 second' end
  from generate_series(1, 121) n;

select is(pruebas.cuenta('salud', 'Municipio Pgtap'), 119, 'cuenta más de 100');
select is(pruebas.cuenta('escuelas', 'Municipio Viejo Pgtap'), 1, 'y las viejas de otro sector');
select is(
  (select count(*)::int from public.vacantes_para_visitantes(100, 'escuelas') where titulo = 'Vacante 1'),
  1, 'la muestra es del sector que se pide'
);
select is(
  (select count(*)::int from public.vacantes_para_visitantes(100, 'escuelas') where sector <> 'escuelas'),
  0, 'y de ningún otro'
);
select is(
  (select titulo from public.vacantes_para_visitantes(1, 'escuelas', '{Municipio Viejo Pgtap}')),
  'Vacante 1', 'primero las de tu municipio, aunque sean más viejas'
);
select is((select count(*)::int from public.vacantes_para_visitantes(500)), 100, 'nunca salen más de 100');

update public.sucursales set estado_seguridad = 'pausada' where id = :metepec;
select is(pruebas.cuenta('salud', 'Municipio Pgtap'), 0, 'el conteo tampoco incluye sucursales en pausa');
update public.sucursales set estado_seguridad = 'normal' where id = :metepec;

select ok(not has_function_privilege('anon', 'public.conteo_para_visitantes()', 'execute'), 'nadie cuenta sin pasar por el Worker');
select ok(not has_function_privilege('authenticated', 'public.conteo_para_visitantes()', 'execute'), 'tampoco con sesión');
select ok(has_function_privilege('service_role', 'public.conteo_para_visitantes()', 'execute'), 'solo el Worker');
select ok(
  not has_function_privilege('service_role', 'privado.vacantes_sin_cuenta()', 'execute'),
  'los renglones completos no los pide nadie'
);

-- 2. El CV: nadie cambia de dueño un renglón ni se agrega a la cuenta de otra persona.
select id as exp from public.experiencias where candidato_id = :'ana' limit 1 \gset
select pruebas.entrar_como(:'ana', 'candidato');
select is(
  pruebas.pista(format($$ update public.experiencias set candidato_id = %L where id = %L $$, :'bety', :'exp')),
  '42501', 'no pasa su experiencia al CV de otra persona'
);
select is(
  pruebas.pista(format($$ insert into public.certificaciones (candidato_id, nombre) values (%L, 'Curso') $$, :'bety')),
  '42501', 'ni agrega un curso al de otra persona'
);
select is(
  pruebas.pista(format($$ update public.candidatos set foto_path = '%s/foto.webp' where perfil_id = %L $$, :'bety', :'ana')),
  '23514', 'ni usa la foto de otra persona como suya'
);
select is(
  pruebas.pista(format($$ update public.candidatos set perfil_id = %L where perfil_id = %L $$, :'bety', :'ana')),
  '42501', 'ni cambia de quién es el CV'
);
select pruebas.salir();

-- 3. La empresa que sí ve el CV no puede tocarlo.
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.experiencias where candidato_id = :'ana'), 1, 'la encargada ve la experiencia de quien se postuló');
with x as (update public.experiencias set puesto = 'Cambiado' where id = :'exp' returning 1)
select is((select count(*)::int from x), 0, 'pero no la cambia');
with x as (delete from public.experiencias where id = :'exp' returning 1)
select is((select count(*)::int from x), 0, 'ni la borra');
select pruebas.salir();

-- 4. Mis postulaciones: cada quien las suyas, y una empresa ninguna.
select pruebas.entrar_como(:'bety', 'candidato');
select is((select string_agg(id::text, ',') from public.mis_postulaciones()), :'p_bety', 'solo ve la suya');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.mis_postulaciones()), 0, 'una empresa no saca nada de ahí');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is((select count(*)::int from public.candidato_contacto), 0, 'el admin sin segundo factor no ve celulares');
select pruebas.salir();

select * from finish();
rollback;
