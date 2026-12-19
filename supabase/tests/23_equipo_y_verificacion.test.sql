-- Parte B · Fase 0: verificación, pausas, cierre y equipo (D-061).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select no_plan();

---------------------------------------------------------------------------------------------------
-- Verificación: de "sin datos" a "verificada"
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'nuevo', 'empresa');
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values ('f0000000-0000-4000-8000-000000000009', 'Fonda Pgtap', 'pyme', 'restaurantes', 'Toluca');
select is((select estado_verificacion from public.organizaciones), 'sin_datos', 'una empresa nueva empieza sin datos');
select is(pruebas.pista($$ update public.organizaciones set estado_verificacion = 'verificada' $$), '42501', 'no se verifica sola');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'falta_rfc', 'sin RFC no se envía');
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, constancia_path)
values ('f0000000-0000-4000-8000-000000000009', 'PEPJ800101AB1', 'Fonda Pgtap', '50000', 'f0000000-0000-4000-8000-000000000009/c.pdf');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'falta_domicilio', 'sin domicilio tampoco');
update public.sucursales set domicilio = 'Calle Siete 7', cp = '50000';
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'bien', 'con todo, se envía');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'transicion_invalida', 'no se envía dos veces');
select is(pruebas.pista($$ select public.resolver_verificacion('organizacion', 'f0000000-0000-4000-8000-000000000009', 'aprobada') $$),
  'sin_permiso', 'la empresa no se aprueba');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista($$ select public.resolver_verificacion('organizacion', 'f0000000-0000-4000-8000-000000000009', 'aprobada') $$),
  'sin_permiso', 'el admin sin segundo factor tampoco');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista($$ select public.resolver_verificacion('organizacion', 'f0000000-0000-4000-8000-000000000009', 'rechazada') $$),
  'falta_motivo', 'Luis no rechaza sin escribir el motivo');
select is(pruebas.pista($$ select public.resolver_verificacion('organizacion', 'f0000000-0000-4000-8000-000000000009', 'rechazada', 'No coincide') $$),
  'bien', 'rechaza con motivo');
select pruebas.salir();

select pruebas.entrar_como(:'nuevo', 'empresa');
select is((select nota from public.verificaciones where resultado = 'rechazada'), 'No coincide', 'la empresa lee el motivo');
select is(pruebas.pista($$ select revisor_id from public.verificaciones $$), '42501', 'pero no quién la revisó');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'espera_para_reintentar', 'espera 30 días para volver a solicitar');
select pruebas.salir();
update public.verificaciones set creado_en = now() - interval '31 days' where organizacion_id = 'f0000000-0000-4000-8000-000000000009';
select pruebas.entrar_como(:'nuevo', 'empresa');
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'falta_rfc', 'a los 30 días, con datos nuevos');
update public.organizacion_rfc set rfc = 'PEPJ800101AB2';
select is(pruebas.pista($$ select public.enviar_a_verificacion() $$), 'bien', 'y se vuelve a enviar');
select pruebas.salir();
select is(pruebas.pista($$ update public.organizacion_plan set estado = 'prueba' where organizacion_id = 'f0000000-0000-4000-8000-000000000009' $$),
  'empresa_sin_verificar', 'la prueba no empieza antes de verificar');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.resolver_verificacion('organizacion', 'f0000000-0000-4000-8000-000000000009', 'aprobada');
select pruebas.salir();
select is(
  (select (e.estado_verificacion, r.estado, s.estado_verificacion)::text
     from public.organizaciones e join public.organizacion_rfc r on r.organizacion_id = e.id join public.sucursales s on s.organizacion_id = e.id
    where e.id = 'f0000000-0000-4000-8000-000000000009'),
  '(verificada,verificado,verificada)', 'aprobar verifica también su RFC y su domicilio');

---------------------------------------------------------------------------------------------------
-- Pausas. Manda el más restrictivo
---------------------------------------------------------------------------------------------------
select vence_en as vence from public.vacantes where id = :v_neza \gset
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format($$ select public.cambiar_seguridad('sucursal', %L, 'pausada', 'x') $$, :neza)), 'sin_permiso', 'la empresa no mueve su seguridad');
select pruebas.salir();

select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('sucursal', :neza, 'pausada', 'Reporte de peligro en revisión');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.postulaciones), 0, 'sucursal pausada: ya no ve postulantes');
select is((select count(*)::int from public.abrir_cv(:'p_ana')), 0, 'ni abre CV');
select is((select count(*)::int from public.experiencias), 0, 'ni lee nada del candidato');
select is(pruebas.pista(format($$ select public.cambiar_estado_postulacion(%L, 'vista') $$, :'p_ana')), 'sin_permiso', 'ni mueve a nadie');
select is((select count(*)::int from public.vacantes where id = :v_neza), 1, 'sí ve que su vacante existe');
select is((select motivo from public.seguridad_eventos), 'Reporte de peligro en revisión', 'y lee el motivo');
select is(pruebas.pista($$ select actor_id from public.seguridad_eventos $$), '42501', 'sin saber quién');
update public.vacantes set horario = 'Otro' where id = :v_neza;
select pruebas.salir();
select is((select horario from public.vacantes where id = :v_neza), null, 'no edita mientras está en pausa');

select pruebas.entrar_como(:'reclutador', 'empresa');
select is((select count(*)::int from public.postulaciones), 1, 'la otra sucursal sigue trabajando');
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select is((select count(*)::int from public.vacantes where organizacion_id = :org), 1, 'el candidato solo ve la sede que no está en pausa');
select is(pruebas.pista(format($$ select public.postularme(%L) $$, :v_neza)), 'vacante_no_disponible', 'y no se postula a la pausada');
select pruebas.salir();

-- Se pausa también la organización; se reactiva en otro orden. Los días se devuelven una sola vez.
update public.vacantes set oculta_desde = now() - interval '4 days' where id = :v_neza;
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('organizacion', :org, 'suspendida', 'Fraude');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is((select count(*)::int from public.postulaciones), 0, 'suspendida: la dueña no ve postulantes de ninguna sede');
select is(pruebas.pista(format($$ insert into public.vacantes (organizacion_id, sucursal_id, titulo, sector) values (%L, %L, 'Nueva', 'salud') $$, :org, :metepec)),
  '42501', 'ni crea vacantes');
select is(pruebas.pista($$ select public.solicitar_cierre() $$), 'transicion_invalida', 'cerrar la cuenta no la libra de la suspensión');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('sucursal', :neza, 'normal');
select pruebas.salir();
select is((select vence_en from public.vacantes where id = :v_neza), :'vence'::timestamptz, 'mientras siga suspendida no se devuelven días');
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('organizacion', :org, 'normal');
select pruebas.salir();
select is((select vence_en from public.vacantes where id = :v_neza), :'vence'::timestamptz + interval '4 days', 'al reactivar recupera los días que estuvo oculta');

-- Pausa de una sola vacante: la empresa no la quita reactivándola.
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select public.cambiar_seguridad('vacante', :v_neza, 'pausada', 'Reporte de engaño');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format($$ update public.vacantes set estado_seguridad = 'normal' where id = %L $$, :v_neza)), '42501', 'la empresa no quita una pausa por reporte');
select pruebas.salir();
select pruebas.entrar_como(:'bety', 'candidato');
select is((select count(*)::int from public.vacantes where id = :v_neza), 0, 'el candidato no ve la vacante pausada por reporte');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Equipo
---------------------------------------------------------------------------------------------------
delete from public.organizaciones where id = 'f0000000-0000-4000-8000-000000000009';
select pruebas.entrar_como(:'reclutador', 'empresa');
select is(pruebas.pista(format($$ select public.invitar_equipo('x@pgtap.test', 'reclutador', %L) $$, :metepec)), 'sin_permiso', 'el reclutador no invita');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.invitar_equipo('x@pgtap.test', 'encargado', %L) $$, :neza)), 'sin_permiso', 'la encargada no nombra encargados');
select is(pruebas.pista(format($$ select public.invitar_equipo('x@pgtap.test', 'reclutador', %L) $$, :metepec)), 'sin_permiso', 'ni invita a otra sede');
select public.invitar_equipo(' Fase0-Nuevo@pgtap.test ', 'reclutador', :neza) as inv \gset
select pruebas.salir();

select pruebas.entrar_como(:'ajena', 'empresa');
select is(pruebas.pista(format($$ select public.aceptar_invitacion_equipo(%L) $$, :'inv')), 'invitacion_no_valida', 'nadie acepta la invitación de otro correo');
select is((select count(*)::int from public.invitaciones_equipo), 0, 'ni la ve');
select pruebas.salir();
select pruebas.entrar_como(:'nuevo', 'empresa');
select is((select empresa_nombre || ' · ' || sucursal_nombre from public.mis_invitaciones_equipo()), 'Hospital Jardín Pgtap · Neza', 'el invitado ve quién lo invita');
select public.aceptar_invitacion_equipo(:'inv');
select results_eq('select id from public.sucursales', format('values (%L::uuid)', :neza), 'entra directo a su sucursal');
select is(pruebas.pista(format($$ select public.aceptar_invitacion_equipo(%L) $$, :'inv')), 'invitacion_no_valida', 'la invitación sirve una vez');
select is(pruebas.pista(format($$ update public.miembros set rol = 'dueno' where perfil_id = %L $$, :'nuevo')), '42501', 'no se sube el rol');
select is(pruebas.pista(format($$ insert into public.miembro_sucursales values (%L, %L, %L) $$, :org, :'nuevo', :metepec)), '42501', 'ni se agrega sucursales');
select pruebas.salir();

select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista(format($$ select public.quitar_miembro(%L) $$, :'reclutador')), 'sin_permiso', 'la encargada no quita a alguien de otra sede');
select is(pruebas.pista(format($$ select public.quitar_miembro(%L) $$, :'duena')), 'sin_permiso', 'ni a la dueña');
select is(pruebas.pista(format($$ select public.quitar_miembro(%L) $$, :'nuevo')), 'bien', 'sí a un reclutador suyo');
select pruebas.salir();
select pruebas.entrar_como(:'nuevo', 'empresa');
select is((select count(*)::int from public.sucursales), 0, 'quien sale del equipo deja de ver todo al instante');
select pruebas.salir();

select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format($$ select public.quitar_miembro(%L) $$, :'duena')), 'ultimo_dueno', 'la cuenta no se queda sin dueño');
select is(pruebas.pista(format($$ select public.asignar_miembro(%L, 'reclutador', array[%L]::uuid[]) $$, :'duena', :neza)), 'ultimo_dueno', 'ni bajándose el rol');
select is(pruebas.pista(format($$ select public.asignar_miembro(%L, 'encargado', array[%L, %L]::uuid[]) $$, :'reclutador', :neza, :metepec)), 'bien', 'nombra a un encargado de dos sedes');
select is(pruebas.pista(format($$ select public.asignar_miembro(%L, 'dueno') $$, :'ajena')), 'sin_permiso', 'no toca a alguien de otra empresa');
select pruebas.salir();

-- Pedir acceso por RFC
insert into public.organizacion_rfc (organizacion_id, rfc, razon_social, cp_fiscal, estado) values (:org, 'HJP010101AA1', 'Jardín', '57000', 'verificado');
select pruebas.entrar_como(:'nuevo', 'empresa');
select is((select public.pedir_acceso('hjp010101aa1')), 'Hospital Jardín Pgtap', 'pide acceso con el RFC de su empresa');
select is(pruebas.pista($$ select public.pedir_acceso('HJP010101AA1') $$), 'ya_solicitado', 'una solicitud a la vez');
select is((select count(*)::int from public.sucursales), 0, 'pedir acceso no da acceso');
select pruebas.salir();
select pruebas.entrar_como(:'encargada', 'empresa');
select is((select count(*)::int from public.solicitudes_acceso), 0, 'las solicitudes solo las ve la dueña');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format($$ select public.resolver_acceso((select id from public.solicitudes_acceso), true, 'encargado', %L) $$, :metepec)), 'bien', 'la dueña acepta con rol y sucursal');
select pruebas.salir();
select pruebas.entrar_como(:'nuevo', 'empresa');
select results_eq('select id from public.sucursales', format('values (%L::uuid)', :metepec), 'y entra a esa sucursal');
select pruebas.salir();

---------------------------------------------------------------------------------------------------
-- Cierre
---------------------------------------------------------------------------------------------------
select pruebas.entrar_como(:'encargada', 'empresa');
select is(pruebas.pista($$ select public.solicitar_cierre() $$), 'sin_permiso', 'solo un dueño cierra la cuenta');
select pruebas.salir();
select pruebas.entrar_como(:'duena', 'empresa');
select is(pruebas.pista(format($$ select public.cerrar_sucursal(%L) $$, :metepec)), 'bien', 'cierra una sucursal');
select is((select estado from public.vacantes where id = :v_metepec), 'cerrada', 'y con ella sus vacantes');
select is(pruebas.pista(format($$ select public.cerrar_sucursal(%L) $$, :neza)), 'ultima_sucursal', 'la última no: para eso se cierra la cuenta');
select is(pruebas.pista($$ select public.solicitar_cierre() $$), 'bien', 'pide cerrar la cuenta');
select is((select count(*)::int from public.postulaciones), 0, 'y deja de ver datos de candidatos');
select pruebas.salir();
select isnt((select cierre_solicitado_en from public.organizaciones where id = :org), null, 'queda la fecha para contar los 90 días');

select * from finish();
rollback;
