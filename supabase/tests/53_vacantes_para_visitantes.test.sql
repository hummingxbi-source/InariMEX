-- Parte C · vista previa pública sin cuenta (D-034, D-111).
begin;
\ir _apoyo.psql
\ir _organizacion.psql
select plan(12);

-- Solo las de esta prueba: tu base local puede tener otras.
create function pruebas.visibles() returns text language sql as $$
  select coalesce(string_agg(titulo, ', ' order by titulo), 'ninguna')
    from public.vacantes_para_visitantes(100) where empresa_nombre = 'Hospital Jardín Pgtap'
$$;
-- Que las de la prueba sean las más nuevas y quepan en el tope.
update public.vacantes set publicada_en = now() where organizacion_id = :org;

select is(pruebas.visibles(), 'Enfermera Metepec, Enfermera Neza', 'se ven las publicadas y vigentes');
select is((select count(*)::int from public.vacantes_para_visitantes(1)), 1, 'respeta el tope que se le pide');
select is(
  (select array_agg(k order by k) from jsonb_object_keys(
    (select to_jsonb(v) from public.vacantes_para_visitantes(1) v)) k),
  '{empresa_nombre,municipio,sector,sueldo_max,sueldo_min,titulo,turno}'::text[],
  'solo sale lo que ya es público'
);

update public.organizacion_plan set estado = 'vencido' where organizacion_id = :org;
select is(pruebas.visibles(), 'ninguna', 'con el plan vencido, no');
update public.organizacion_plan set estado = 'activo' where organizacion_id = :org;
select is(pruebas.visibles(), 'Enfermera Metepec, Enfermera Neza', 'al pagar, regresan');

update public.sucursales set estado_seguridad = 'pausada' where id = :metepec;
select is(pruebas.visibles(), 'Enfermera Neza', 'las de una sucursal en pausa, no');
update public.vacantes set vence_en = now() - interval '1 minute' where id = :v_neza;
select is(pruebas.visibles(), 'ninguna', 'ni las que ya vencieron');
update public.vacantes set vence_en = now() + interval '1 day', estado = 'pausada' where id = :v_neza;
select is(pruebas.visibles(), 'ninguna', 'ni las pausadas');
update public.vacantes set estado = 'publicada', estado_seguridad = 'pausada' where id = :v_neza;
select is(pruebas.visibles(), 'ninguna', 'ni las pausadas por seguridad');

select ok(not has_function_privilege('anon', 'public.vacantes_para_visitantes(int, text, text[])', 'execute'), 'nadie la llama sin pasar por el Worker');
select ok(not has_function_privilege('authenticated', 'public.vacantes_para_visitantes(int, text, text[])', 'execute'), 'tampoco con sesión');
select ok(has_function_privilege('service_role', 'public.vacantes_para_visitantes(int, text, text[])', 'execute'), 'solo el Worker');
select * from finish();
rollback;
