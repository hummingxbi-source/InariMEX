-- Parte A · RLS del bucket de fotos y de candidatos.foto_path (RF-11).
begin;
\ir _apoyo.psql
select plan(10);

select pruebas.crear_usuario('ana@pgtap.test', 'candidato') as ana \gset
select pruebas.crear_usuario('luis@pgtap.test', 'candidato') as luis \gset
select pruebas.crear_usuario('beto@pgtap.test', 'empresa') as beto \gset

insert into public.candidatos (perfil_id) values (:'ana'), (:'luis');
insert into storage.objects (bucket_id, name) values ('fotos-candidatos', :'luis' || '/foto.webp');

select is((select public from storage.buckets where id = 'fotos-candidatos'), false, 'el bucket es privado');

select pruebas.entrar_como(:'ana', 'candidato');
select lives_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('fotos-candidatos', '%s/foto.webp') $$, :'ana'),
  'sube su foto en su carpeta'
);
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('fotos-candidatos', '%s/foto.webp') $$, :'luis'),
  '42501', null, 'no sube en la carpeta de otro'
);
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('fotos-candidatos', '%s/otra.png') $$, :'ana'),
  '42501', null, 'solo con el nombre foto.webp o foto.jpg'
);
select is_empty(
  format($$ select 1 from storage.objects where name like '%s/%%' $$, :'luis'),
  'no ve la foto de otro'
);
-- Supabase no deja borrar directo en storage.objects; se intenta reemplazarla (afecta 0 renglones).
update storage.objects set owner = :'ana' where name = :'luis' || '/foto.webp';
select lives_ok(
  format($$ update public.candidatos set foto_path = '%s/foto.webp' $$, :'ana'),
  'guarda la ruta de su foto'
);
select throws_ok(
  format($$ update public.candidatos set foto_path = '%s/foto.webp' $$, :'luis'),
  '23514', null, 'no apunta su foto a la de otra persona'
);
select pruebas.salir();

select is((select owner from storage.objects where name = :'luis' || '/foto.webp'), null,
  'no reemplaza la foto de otro');

select pruebas.entrar_como(:'beto', 'empresa');
select is_empty($$ select 1 from storage.objects where bucket_id = 'fotos-candidatos' $$,
  'la empresa no ve fotos');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('fotos-candidatos', '%s/foto.webp') $$, :'beto'),
  '42501', null, 'una empresa no sube fotos de candidato'
);
select pruebas.salir();

select * from finish();
rollback;
