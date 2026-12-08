begin;
\ir _apoyo.psql
select plan(3);

-- ARQUITECTURA 9.2: RLS activado en todas las tablas. Falla si alguien agrega una tabla sin RLS.
select is(
  (select array_agg(c.relname::text order by c.relname)
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  null,
  'todas las tablas de public tienen RLS'
);

-- El visitante (anon) no tiene ningún permiso sobre tablas de public.
select is(
  (select array_agg(distinct table_name::text order by table_name::text)
     from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'),
  null,
  'anon no tiene permisos sobre tablas de public'
);

-- Las funciones de privado no las puede ejecutar cualquiera.
select is(
  (select array_agg(p.proname::text order by p.proname)
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' and has_function_privilege('anon', p.oid, 'execute')),
  null,
  'anon no ejecuta funciones de privado'
);

select * from finish();
rollback;
