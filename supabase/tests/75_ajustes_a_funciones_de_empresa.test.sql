-- Ajustes de C a funciones de B (D-141).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(27);

-- Reportes ------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'ana', 'candidato');
select public.reportar('vacante', :v_neza, 'oferta_falsa', 'Creo que la oferta es falsa');
select pruebas.salir();
update public.reportes set ocurrio_en = current_date - 5, creado_en = now() - interval '4 days' where reporta_id = :'ana';
select id as rep from public.reportes where reporta_id = :'ana' \gset
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.resolver_reporte(:'rep', true, 'Revisado por la prueba');
select pruebas.salir();
insert into public.miembro_sucursales (organizacion_id, perfil_id, sucursal_id) values (:org, :'reclutador', :neza);

select pruebas.entrar_como(:'duena', 'empresa');
select is((select ocurrio_en from public.reportes_de_mi_empresa()), null, 'sin la fecha en que ocurrió');
select ok((select creado_en > now() - interval '1 day' from public.reportes_de_mi_empresa()), 'la fecha es la de la resolución, no la del reporte');
select pruebas.salir();
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(pruebas.pista(format('select public.responder_reporte(%L, %L)', :'rep', 'intento')), 'sin_permiso', 'quien recluta no responde, aunque atienda la sucursal');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format('select public.responder_reporte(%L, %L)', :'rep', 'Respuesta')), 'bien', 'la encargada, sí');
select pruebas.salir();
update public.miembros set rol = 'encargado' where perfil_id = :'reclutador';
delete from public.miembro_sucursales where perfil_id = :'reclutador' and sucursal_id = :neza;
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(pruebas.pista(format('select public.responder_reporte(%L, %L)', :'rep', 'intento')), 'sin_permiso', 'el encargado de otra sucursal, no');
select pruebas.salir();

-- Mensajes ------------------------------------------------------------------------------------------
select ok(privado.parece_contacto(t), 'avisa: ' || t) from unnest(array[
  'márcame al 5512345678', '+525512345678', '+52 55 1234 5678', '(55) 1234-5678', '55 12345678',
  '722 123 4567', '(722) 123 45 67', '55 12 34 56 78', '55-12-34-56-78', '5 5 1 2 3 4 5 6 7 8',
  'ana@correo.test', 'manda whatsapp']) t;
select ok(not privado.parece_contacto(t), 'no avisa: ' || t) from unnest(array[
  'Horario de 8 a 5, sueldo de 12000 a 15000', 'De $12,000 a $15,000 al mes', '12000 - 15000',
  'Preséntate el 27-12-2026 a las 09:30', 'Calle Uno 1234, CP 57000, piso 3, a las 10', '2024, 2025 y 2026',
  'Trae 2 copias']) t;

-- Buscar talento ------------------------------------------------------------------------------------
update public.candidatos set visible = true where perfil_id = :'ana';
-- La foto se guarda en una ruta propia de la persona.
update public.candidatos set foto_path = :'ana' || '/foto.webp' where perfil_id = :'ana';
select pruebas.entrar_como(:'duena', 'empresa');
select is((select foto_path from public.buscar_talento(null, 'salud', 'Toluca') where perfil_id = :'ana'), null, 'la búsqueda no entrega la foto');
select is((select count(*)::int from public.buscar_talento(null, 'salud', 'Toluca') where perfil_id = :'ana'), 1, 'pero sí a la persona');
select ok(not has_function_privilege('anon', 'public.buscar_talento(text,text,text,text,integer,integer)', 'execute')
      and not has_function_privilege('anon', 'public.responder_reporte(uuid,text)', 'execute')
      and not has_function_privilege('authenticated', 'privado.parece_contacto(text)', 'execute'), 'los permisos siguen igual');
select * from finish();
rollback;
