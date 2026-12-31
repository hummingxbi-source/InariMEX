-- Parte C: GraphQL apagado también en los ambientes publicados (V4.3 de ASVS). Ver D-175.
-- La app no lo usa. En local ya venía apagado; un proyecto de Supabase puede traerlo prendido.
drop extension if exists pg_graphql;
