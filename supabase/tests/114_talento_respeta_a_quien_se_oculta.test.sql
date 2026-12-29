-- Parte A, sobre funciones de B · la base de talentos respeta a quien se ocultó de una empresa (D-189).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(18);
-- Una vacante de Metepec y otra ajena, para invitar a Ana, que solo se postuló a Neza.
update public.vacantes set vence_en = now() + interval '20 days' where id in (:v_neza, :v_metepec, :v_ajena);
create function pruebas.encuentra(p_id uuid) returns boolean language sql as $$
  select exists (select 1 from public.buscar_talento(null, 'salud', 'Toluca') where perfil_id = p_id)
$$;
grant execute on function pruebas.encuentra(uuid) to authenticated;

-- Antes de ocultarse, la empresa ajena la encuentra y abre su CV.
select pruebas.entrar_como(:'ajena', 'empresa');
select ok(pruebas.encuentra(:'ana'), 'una empresa cualquiera la encuentra');
select is((select count(*)::int from public.abrir_cv_de_la_base(:'ana')), 1, 'y abre su CV');
select ok(exists (select 1 from public.experiencias where candidato_id = :'ana'), 'con su experiencia');
select pruebas.salir();

select pruebas.entrar_como(:'ana', 'candidato');
select public.ocultar_mi_cv_a(:otra);
select pruebas.salir();

select pruebas.entrar_como(:'ajena', 'empresa');
select ok(not pruebas.encuentra(:'ana'), 'ya no la encuentra');
select ok(pruebas.encuentra(:'bety'), 'a las demás sí');
select is(pruebas.pista(format('select public.abrir_cv_de_la_base(%L)', :'ana')), 'sin_permiso', 'ni abre su CV otra vez');
select ok(not exists (select 1 from public.experiencias where candidato_id = :'ana'), 'ni ve lo que ya había abierto');
select ok(not exists (select 1 from public.perfiles where id = :'ana'), 'ni su nombre');
select is(pruebas.pista(format('select public.invitar_candidato(%L, %L)', :v_ajena, :'ana')), 'sin_permiso', 'ni la invita');
select is(pruebas.pista(format('select public.guardar_en_talento(%L)', :'ana')), 'sin_permiso', 'ni la guarda');
select pruebas.salir();

-- Las demás empresas no cambian.
select pruebas.entrar_como(:'duena', 'empresa');
select ok(pruebas.encuentra(:'ana'), 'otra empresa la sigue encontrando');
select is(pruebas.pista(format('select public.invitar_candidato(%L, %L)', :v_metepec, :'ana')), 'bien', 'y la puede invitar');
select pruebas.salir();

-- Oculta para toda la organización, no para una sucursal; pero donde se postuló sí la ven.
select pruebas.entrar_como(:'ana', 'candidato');
select public.ocultar_mi_cv_a(:org);
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select ok(not pruebas.encuentra(:'ana'), 'Metepec tampoco la encuentra');
select ok(not exists (select 1 from public.experiencias where candidato_id = :'ana'), 'ni ve su CV');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select ok(not pruebas.encuentra(:'ana'), 'Neza no la encuentra en la base');
select is((select count(*)::int from public.abrir_cv(:'p_ana')), 1, 'pero abre el CV de su postulación (RN-05)');
select ok(exists (select 1 from public.experiencias where candidato_id = :'ana'), 'con su experiencia');
select pruebas.salir();

select pruebas.entrar_como(:'ana', 'candidato');
select public.volver_a_mostrar_mi_cv_a(:otra);
select pruebas.salir();
select pruebas.entrar_como(:'ajena', 'empresa');
select ok(pruebas.encuentra(:'ana'), 'al quitarla de la lista, vuelve a salir');
select pruebas.salir();

select * from finish();
rollback;
