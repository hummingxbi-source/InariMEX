-- Parte B · Fase 4 (EMPRESA-CIERRE 3.3, D-096): la empresa ve el motivo de un reporte que procedió
-- y responde con evidencia. Lo que se cuida: nunca ve quién reportó; solo ve reportes de su
-- organización que ya procedieron; el reclutador no responde reportes de una sucursal que no atiende;
-- otra empresa no ve nada; y nadie escribe una respuesta directo (solo por `responder_reporte`).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(9);

-- Ana (que se postuló a la vacante de Neza) la reporta.
select pruebas.entrar_como(:'ana', 'candidato');
select public.reportar('vacante', :v_neza, 'oferta_falsa', 'Creo que la oferta es falsa');
select pruebas.salir();

-- El id se lee con el rol de la prueba (sin RLS), como en 46: la tabla reportes solo la lee el admin.
select id as rep from public.reportes where reporta_id = :'ana' limit 1 \gset

-- El administrador (con aal2, si no es_admin es falso) revisa y el reporte procede (no se pausa solo).
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.resolver_reporte(:'rep', true, 'Revisado por la prueba');
select pruebas.salir();

-- La dueña ve el reporte, con su motivo, y sin quién lo reportó (la función no devuelve reporta_id).
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  (select count(*)::int from public.reportes_de_mi_empresa() where id = :'rep'),
  1,
  'la dueña ve el reporte que procedió sobre su vacante'
);
select is(
  (select afecta from public.reportes_de_mi_empresa() where id = :'rep'),
  'vacante',
  've que el reporte es sobre una vacante'
);
select ok(
  not exists (
    select 1 from information_schema.parameters p
     join information_schema.routines r on r.specific_name = p.specific_name
    where r.routine_name = 'reportes_de_mi_empresa' and p.parameter_mode = 'OUT'
      and p.parameter_name in ('reporta_id', 'relato')
  ),
  'reportes_de_mi_empresa no devuelve quién reportó ni el relato'
);
-- La dueña responde con evidencia.
select is(
  pruebas.pista(format($$ select public.responder_reporte(%L, 'El domicilio real es Calle Uno 1') $$, :'rep')),
  'bien',
  'la dueña responde el reporte con evidencia'
);
select is(
  (select respondido from public.reportes_de_mi_empresa() where id = :'rep'),
  true,
  'el reporte queda marcado como respondido'
);
select pruebas.salir();

-- El reclutador de Metepec no puede responder un reporte de Neza (no atiende esa sucursal).
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(
  pruebas.pista(format($$ select public.responder_reporte(%L, 'intento') $$, :'rep')),
  'sin_permiso',
  'el reclutador no responde reportes de una sucursal que no atiende'
);
select pruebas.salir();

-- Otra empresa no ve el reporte.
select pruebas.entrar_como(:'ajena', 'empresa');
select is(
  (select count(*)::int from public.reportes_de_mi_empresa()),
  0,
  'otra empresa no ve los reportes ajenos'
);
select pruebas.salir();

-- Un reporte abierto (sin resolver) no se le muestra a la empresa.
select pruebas.entrar_como(:'bety', 'candidato');
select public.reportar('vacante', :v_metepec, 'oferta_falsa', 'Otra vez');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(
  (select count(*)::int from public.reportes_de_mi_empresa() where afectado = 'Metepec'),
  0,
  'un reporte abierto todavía no se le muestra a la empresa'
);
-- Nadie escribe una respuesta directo en la tabla (solo por la función).
select is(
  pruebas.pista(format($$ insert into public.reporte_respuestas (reporte_id, organizacion_id, texto)
                          values (%L, %L, 'directo') $$, :'rep', 'f0000000-0000-4000-8000-000000000001')),
  '42501',
  'no se puede escribir una respuesta directo en la tabla'
);
select pruebas.salir();

select * from finish();
rollback;
