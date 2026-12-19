-- Parte B · logo de la empresa (D-033): la columna y el bucket de Storage.
begin;
\ir _apoyo.psql
select plan(6);

select pruebas.crear_usuario('ana@pgtap.test', 'candidato') as ana \gset
select pruebas.crear_usuario('beto@pgtap.test', 'empresa') as beto \gset

insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio)
values ('e9000000-0000-4000-8000-000000000001', 'Clínica Pgtap', 'pyme', 'salud', 'Toluca');
insert into storage.objects (bucket_id, name)
values ('logos-empresas', 'e9000000-0000-4000-8000-000000000001/logo.webp');

select is((select public from storage.buckets where id = 'logos-empresas'), false, 'el bucket es privado');
select lives_ok(
  $$ update public.organizaciones set logo_path = 'e9000000-0000-4000-8000-000000000001/logo.webp'
     where id = 'e9000000-0000-4000-8000-000000000001' $$,
  'la ruta del logo va en la carpeta de su empresa'
);
select throws_ok(
  $$ update public.organizaciones set logo_path = 'otra/logo.webp'
     where id = 'e9000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'no apunta su logo a otra carpeta'
);

select pruebas.entrar_como(:'ana', 'candidato');
select isnt_empty(
  $$ select 1 from storage.objects where bucket_id = 'logos-empresas' $$,
  'con sesión se ve el logo'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('logos-empresas', 'e9000000-0000-4000-8000-000000000001/logo.webp') $$,
  '42501', null, 'nadie sube logos con su token'
);

select pruebas.entrar_como(:'beto', 'empresa');
select throws_ok(
  $$ update public.organizaciones set logo_path = null $$,
  '42501', null, 'la empresa no cambia la ruta del logo con su token'
);

select * from finish();
rollback;
