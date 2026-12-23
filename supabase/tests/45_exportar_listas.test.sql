-- Parte C · exportar listas (RF-85, D-095). Hay datos de ejemplo en la base: se busca lo propio.
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(15);

create function pruebas.renglon(lista text, clave text, valor text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public.exportar_lista(lista)::jsonb) e where e ->> clave = valor
$$;
grant execute on function pruebas.renglon to authenticated;
create function pruebas.exportaciones(quien uuid) returns int language sql security definer as $$
  select count(*)::int from public.auditoria where actor_id = quien and accion = 'datos.exportar'
$$;

select ok(not has_function_privilege('anon', 'public.exportar_lista(text)', 'execute'), 'el visitante no');
select pruebas.entrar_como(:'duena', 'empresa', 'aal2');
select is(pruebas.pista($$select public.exportar_lista('candidatos')$$), 'sin_permiso', 'una empresa no exporta');
select pruebas.salir();
select pruebas.entrar_como(:'ana', 'candidato', 'aal2');
select is(pruebas.pista($$select public.exportar_lista('candidatos')$$), 'sin_permiso', 'un candidato tampoco');
select pruebas.salir();
select pruebas.entrar_como(:'admin', 'admin', 'aal1');
select is(pruebas.pista($$select public.exportar_lista('candidatos')$$), 'sin_permiso', 'pide segundo factor');
select pruebas.salir();
select is(pruebas.exportaciones(:'admin'), 0, 'lo que se negó no se anota como exportado');

update public.perfiles set creado_en = '2026-01-02 05:59:00+00' where id = :'ana';
select pruebas.entrar_como(:'admin', 'admin', 'aal2');
select is(pruebas.pista($$select public.exportar_lista('pagos')$$), 'lista_desconocida', 'solo las listas que existen');
select pruebas.renglon('candidatos', 'correo', 'fase0-ana@pgtap.test') as ana_r \gset
select pruebas.renglon('empresas', 'nombre', 'Hospital Jardín Pgtap') as org_r \gset
select pruebas.renglon('vacantes', 'titulo', 'Enfermera Neza') as vac_r \gset
select pruebas.salir();

select is(:'ana_r'::jsonb ->> 'postulaciones', '1', 'candidatos: con sus postulaciones');
select is(:'ana_r'::jsonb ->> 'registro', '2026-01-01', 'el día es el del centro de México');
select is((select string_agg(k, ' ' order by k) from jsonb_object_keys(:'ana_r'::jsonb) k),
  'correo correo_confirmado estado municipio nombre postulaciones puesto registro sector',
  'no sale celular, CV, foto ni sueldo');
select is(:'org_r'::jsonb ->> 'correo', 'fase0-duena@pgtap.test', 'empresas: con el correo de su dueña, no del equipo');
select is((:'org_r'::jsonb ->> 'sucursales') || '/' || (:'org_r'::jsonb ->> 'vacantes'), '2/2', 'y sus cantidades');
select is(:'org_r'::jsonb ->> 'plan', 'activo', 'y su plan');
select is(:'vac_r'::jsonb ->> 'empresa', 'Hospital Jardín Pgtap', 'vacantes: con su empresa');
select is(pruebas.exportaciones(:'admin'), 3, 'cada exportación queda en la bitácora');
select is((select (detalle ->> 'registros')::int from public.auditoria
            where actor_id = :'admin' and accion = 'datos.exportar' and recurso_id = 'vacantes'),
  (select count(*)::int from public.vacantes), 'con cuántos renglones llevaba');
select * from finish();
rollback;
