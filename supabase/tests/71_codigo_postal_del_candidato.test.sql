-- Parte A · código postal y colonia del candidato (RF-108, D-132). Mismo candado que el celular.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(20);

-- La dueña del dato -----------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select lives_ok(
  format($$ insert into public.candidato_ubicacion (candidato_id, codigo_postal, colonia) values (%L, '01000', 'San Ángel') $$, :'ana'),
  'la candidata guarda su código postal, también con cero al inicio'
);
select is(pruebas.pista($$ update public.candidato_ubicacion set codigo_postal = '5214' $$), '23514', 'cuatro dígitos no');
select is(pruebas.pista($$ update public.candidato_ubicacion set codigo_postal = '5214a' $$), '23514', 'letras tampoco');
select is(pruebas.pista($$ update public.candidato_ubicacion set colonia = ' ' $$), '23514', 'una colonia en blanco no');
select is(pruebas.pista($$ update public.candidato_ubicacion set colonia = repeat('a', 121) $$), '23514', 'ni una de más de 120');
select is(
  pruebas.pista(format($$ insert into public.candidato_ubicacion (candidato_id, codigo_postal, colonia) values (%L, '52140', null)
    on conflict (candidato_id) do update set codigo_postal = excluded.codigo_postal, colonia = excluded.colonia $$, :'ana')),
  'bien', 'la cambia'
);
select results_eq('select codigo_postal, colonia from public.candidato_ubicacion', $$ values ('52140', null::text) $$, 'y borra su colonia dejándola vacía');
select is(
  pruebas.pista(format($$ insert into public.candidato_ubicacion (candidato_id, codigo_postal) values (%L, '50000') $$, :'bety')),
  '42501', 'no la agrega a nombre de otra'
);
select is(
  pruebas.pista(format($$ update public.candidato_ubicacion set candidato_id = %L $$, :'bety')),
  '42501', 'ni le pasa la suya'
);
select pruebas.salir();

-- Otra candidata --------------------------------------------------------------------------------------
select pruebas.entrar_como(:'bety', 'candidato');
select is_empty('select 1 from public.candidato_ubicacion', 'otra candidata no la ve');
update public.candidato_ubicacion set codigo_postal = '99999' where candidato_id = :'ana';
select pruebas.salir();
select is((select codigo_postal from public.candidato_ubicacion where candidato_id = :'ana'), '52140', 'ni la cambia');

-- La empresa: nunca, ni con la entrevista confirmada --------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select municipio from public.abrir_cv(:'p_ana')), 'Toluca', 'la empresa abre el CV');
select is_empty('select 1 from public.candidato_ubicacion', 'pero no ve dónde vive');
select public.cambiar_estado_postulacion(:'p_ana', 'vista');
select public.cambiar_estado_postulacion(:'p_ana', 'en_revision');
select public.agendar_entrevista(:'p_ana', 'llamada', now() + interval '1 day') as cita \gset
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato');
select public.responder_entrevista(:'cita', 'confirmada');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select celular from public.contacto_de_postulante(:'p_ana')), '5512345678', 'con la entrevista confirmada ve el celular');
select is_empty('select 1 from public.candidato_ubicacion', 'y sigue sin ver dónde vive');
select is(
  pruebas.pista(format($$ insert into public.candidato_ubicacion (candidato_id, codigo_postal) values (%L, '50000') $$, :'ana')),
  '42501', 'ni la escribe'
);
select pruebas.salir();
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proargnames && array['codigo_postal', 'colonia']),
  0, 'ninguna función pública la devuelve'
);

-- Admin y borrado -------------------------------------------------------------------------------------
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is_empty('select 1 from public.candidato_ubicacion', 'un admin sin segundo factor no la ve');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is((select count(*)::int from public.candidato_ubicacion where candidato_id = :'ana'), 1, 'con segundo factor sí');
select pruebas.salir();
delete from public.candidatos where perfil_id = :'ana';
select is_empty(format('select 1 from public.candidato_ubicacion where candidato_id = %L', :'ana'), 'se borra con el CV');

select * from finish();
rollback;
