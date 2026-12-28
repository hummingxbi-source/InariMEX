-- Parte C · resumen diario de vacantes para el candidato (NT-07, RN-09, D-159).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(25);

-- Una hora fija, lejos de lo que ya hay en la base: miércoles 10 de marzo de 2100, 7:00 en México.
\set ahora '''2100-03-10 13:00+00'''
delete from public.correo_outbox;
delete from public.avisos;
update auth.users set email_confirmed_at = now() where id in (:'ana', :'bety');
create function pruebas.resumen_de(p_id uuid) returns text language sql as $$
  select coalesce(string_agg(x.v ->> 'titulo', ',' order by x.n), '')
    from public.correo_outbox c, jsonb_array_elements(c.datos -> 'vacantes') with ordinality x (v, n)
   where c.perfil_id = p_id and c.tipo = 'vacantes_para_ti' and c.estado = 'pendiente';
$$;
-- Otra vacante de la empresa ajena, publicada a esa hora.
create function pruebas.vacante(p_titulo text, p_publicada timestamptz, p_municipio text default 'Toluca',
  p_sector text default 'salud', p_turno text default 'matutino', p_sueldo int default 12000)
returns uuid language sql as $$
  insert into public.vacantes (organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato,
    prestaciones, municipio, estado, publicada_en)
  values ('f0000000-0000-4000-8000-000000000002', p_titulo, p_sector, repeat('Descripción de prueba. ', 3), p_sueldo,
    p_sueldo + 2000, p_turno, 'planta', '{de_ley}', p_municipio, 'publicada', p_publicada)
  returning id;
$$;
create function pruebas.resumir(p_ahora timestamptz) returns int language plpgsql as $$
declare n int; total int := 0;
begin
  loop
    n := public.resumir_vacantes(p_ahora, 1);
    exit when n = 0;
    total := total + n;
  end loop;
  return total;
end;
$$;

select ok((select relrowsecurity from pg_class where oid = 'public.resumen_vacantes'::regclass), 'con RLS');
select ok(not has_table_privilege('authenticated', 'public.resumen_vacantes', 'select')
      and not has_table_privilege('service_role', 'public.resumen_vacantes', 'select'), 'nadie la lee desde la app');
select ok(not has_function_privilege('authenticated', 'public.resumir_vacantes(timestamptz, integer)', 'execute')
      and has_function_privilege('service_role', 'public.resumir_vacantes(timestamptz, integer)', 'execute'),
  'solo la corre la tarea');

select is(pruebas.resumir(:ahora), 0, 'sin vacantes nuevas no revisa a nadie');

-- Primer resumen ------------------------------------------------------------------------------------
select pruebas.vacante('Lejos', timestamptz :ahora - interval '3 hours', 'Texcoco') as v_lejos \gset
select pruebas.vacante('Cerca', timestamptz :ahora - interval '5 hours') as v_cerca \gset
select pruebas.vacante('Vieja', timestamptz :ahora - interval '2 days');
select pruebas.vacante('Otro sector', timestamptz :ahora - interval '1 hour', 'Toluca', 'restaurantes');
select pruebas.resumir(:ahora);
select is((select count(*)::int from public.resumen_vacantes where perfil_id in (:'ana', :'bety')
  and revisado_en = :ahora), 2, 'revisa a las dos');
select is(pruebas.resumen_de(:'ana'), 'Cerca,Lejos', 'solo su sector y del último día, primero la que más le queda');
select ok((select enviar_desde = timestamptz '2100-03-10 14:00+00' from public.correo_outbox where perfil_id = :'ana'),
  'sale a las 8:00 de México');
select is((select datos -> 'vacantes' -> 0 from public.correo_outbox where perfil_id = :'ana'),
  jsonb_build_object('id', :'v_cerca', 'titulo', 'Cerca', 'empresa', 'Empresa Ajena Pgtap', 'municipio', 'Toluca',
                     'sueldo_min', 12000, 'sueldo_max', 14000), 'con lo que dice cada una');
select is((select count(*)::int from public.avisos where perfil_id = :'ana' and tipo = 'vacantes_para_ti'), 1,
  'y un aviso en la campana');
select is(pruebas.resumir(timestamptz :ahora + interval '3 hours'), 0, 'el mismo día ya no revisa a nadie');
select is((select count(*)::int from public.correo_outbox where perfil_id = :'ana'), 1, 'ni manda otro');

-- Al día siguiente, solo lo nuevo -------------------------------------------------------------------
delete from public.correo_outbox;
select pruebas.vacante('Del jueves', timestamptz :ahora + interval '2 hours');
select ok(pruebas.resumir(timestamptz :ahora + interval '1 day') >= 2, 'al día siguiente sí');
select is(pruebas.resumen_de(:'ana'), 'Del jueves', 'no repite las de ayer');

-- Tope de 5 y a quién no se le manda ----------------------------------------------------------------
delete from public.correo_outbox;
select pruebas.vacante('Nueva ' || n, timestamptz :ahora + interval '30 hours' + n * interval '1 minute')
  from generate_series(1, 7) n;
select pruebas.vacante('No le queda', timestamptz :ahora + interval '31 hours', 'Texcoco', 'salud', 'nocturno', 3000) as v_no \gset
update public.vacantes set habilidades = '{Buceo,Paracaidismo}', experiencia_min_meses = 60, escolaridad_min = 'doctorado'
 where id = :'v_no';
select ok(privado.calcular_coincidencia(:'ana', :'v_no') < 40, 'una que casi no coincide');
select pruebas.entrar_como(:'bety', 'candidato');
select public.guardar_preferencia_avisos('vacantes', 'nunca');
select pruebas.salir();
select pruebas.resumir(timestamptz :ahora + interval '2 days');
select is((select datos ->> 'total' || ':' || jsonb_array_length(datos -> 'vacantes') from public.correo_outbox
  where perfil_id = :'ana'), '7:5', 'enseña 5, cuenta las 7 y deja fuera la que no le queda');
select is(pruebas.resumen_de(:'bety'), '', 'a quien lo apagó, nada');

delete from public.correo_outbox;
select pruebas.vacante('Ya postulada', timestamptz :ahora + interval '50 hours') as v_ya \gset
select pruebas.vacante('Ya invitada', timestamptz :ahora + interval '50 hours') as v_inv \gset
select pruebas.vacante('Pausada', timestamptz :ahora + interval '50 hours') as v_pausa \gset
select pruebas.vacante('Nueva para Ana', timestamptz :ahora + interval '50 hours');
select pruebas.entrar_como(:'ana', 'candidato');
select public.postularme(:'v_ya');
select pruebas.salir();
insert into public.invitaciones (vacante_id, organizacion_id, candidato_id) values (:'v_inv', :otra, :'ana');
update public.vacantes set estado = 'pausada' where id = :'v_pausa';
select pruebas.resumir(timestamptz :ahora + interval '3 days');
select is(pruebas.resumen_de(:'ana'), 'Nueva para Ana', 'sin las que ya se postuló, ya la invitaron o están en pausa');

delete from public.correo_outbox;
select pruebas.vacante('Con la cuenta suspendida', timestamptz :ahora + interval '80 hours');
update public.perfiles set estado = 'suspendido' where id = :'ana';
select pruebas.resumir(timestamptz :ahora + interval '4 days');
select is(pruebas.resumen_de(:'ana'), '', 'a una cuenta suspendida, nada');
update public.perfiles set estado = 'activo' where id = :'ana';
update auth.users set email_confirmed_at = null where id = :'ana';
select pruebas.resumir(timestamptz :ahora + interval '4 days');
select is(pruebas.resumen_de(:'ana'), '', 'ni a un correo sin confirmar');
update auth.users set email_confirmed_at = now() where id = :'ana';

-- Si la tarea no corrió, se junta hasta una semana.
select pruebas.vacante('De hace 8 días', timestamptz :ahora + interval '6 days');
select pruebas.vacante('De hace 6 días', timestamptz :ahora + interval '8 days');
select pruebas.resumir(timestamptz :ahora + interval '14 days');
select is(pruebas.resumen_de(:'ana'), 'De hace 6 días', 'nunca junta más de una semana');

-- Quien lo vuelve a prender recibe lo nuevo, no lo de cuando lo tenía apagado.
delete from public.correo_outbox;
update public.preferencias_aviso set frecuencia = 'siempre' where perfil_id = :'bety' and categoria = 'vacantes';
select pruebas.vacante('Al volver', timestamptz :ahora + interval '29 days 20 hours');
select pruebas.resumir(timestamptz :ahora + interval '30 days');
select is(pruebas.resumen_de(:'bety'), 'Al volver', 'al prenderlo otra vez vuelve a llegar');

-- Una empresa pausada por seguridad no sale.
delete from public.correo_outbox;
select pruebas.vacante('De empresa pausada', timestamptz :ahora + interval '30 days 5 hours');
update public.organizaciones set estado_seguridad = 'pausada' where id = :otra;
select is(pruebas.resumir(timestamptz :ahora + interval '31 days'), 0, 'sin vacantes visibles no hay nada que revisar');
update public.organizaciones set estado_seguridad = 'normal' where id = :otra;

-- Baja de un clic y borrado -------------------------------------------------------------------------
select pruebas.resumir(timestamptz :ahora + interval '31 days');
select isnt(pruebas.resumen_de(:'ana'), '', 'al reactivarla, ya salen');
update public.correo_outbox set enviar_desde = now();
select baja as llave from public.preferencias_aviso where perfil_id = :'ana' and categoria = 'vacantes' \gset
set local role service_role;
select is((select baja from public.tomar_correos(50) where correo = 'fase0-ana@pgtap.test' and tipo = 'vacantes_para_ti'),
  :'llave'::uuid, 'el correo lleva su enlace para apagarlo');
reset role;
delete from auth.users where id = :'ana';
select is((select count(*)::int from public.resumen_vacantes where perfil_id = :'ana'), 0, 'al borrar la cuenta no queda nada');

select * from finish();
rollback;
