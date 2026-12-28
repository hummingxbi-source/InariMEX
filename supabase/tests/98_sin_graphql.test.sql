-- Parte C · GraphQL está apagado (V4.3, D-175).
begin;
select plan(1);
select is((select count(*)::int from pg_extension where extname = 'pg_graphql'), 0, 'GraphQL no está instalado');
select * from finish();
rollback;
