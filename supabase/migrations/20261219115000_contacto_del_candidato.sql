-- Partes A y B · Fase 0: el celular sale de `candidatos` a su propia tabla (RN-29, D-062).
-- Emmanuel: es tu tabla. Juan Pablo lo pidió el 19 de diciembre.
--
-- RLS decide por renglón, no por columna: con el celular en el mismo renglón que el CV, quien podía
-- leer el CV también podía leer el celular. Aparte, cada uno tiene su permiso. La empresa no tiene
-- ninguno sobre esta tabla: lo recibe de contacto_de_postulante, con una entrevista confirmada.

create table public.candidato_contacto (
  candidato_id uuid primary key references public.candidatos (perfil_id) on delete cascade,
  -- Se puede repetir: hay familias que comparten teléfono (cambia RF-01).
  celular text not null check (celular ~ '^[0-9]{10}$'),
  actualizado_en timestamptz not null default now()
);

comment on table public.candidato_contacto is
  'Parte A. Celular del candidato, aparte del CV. La empresa no lee esta tabla (RN-29). El correo vive en Auth.';

insert into public.candidato_contacto (candidato_id, celular)
select perfil_id, celular from public.candidatos where celular is not null;

alter table public.candidatos drop column celular;
comment on table public.candidatos is 'Parte A. Perfil y CV del candidato, sin datos de contacto.';

create trigger candidato_contacto_actualizado_en
before update on public.candidato_contacto
for each row execute function privado.tocar_actualizado_en();

alter table public.candidato_contacto enable row level security;
revoke all on public.candidato_contacto from anon, authenticated;
grant select, insert (candidato_id, celular), update (candidato_id, celular) on public.candidato_contacto
  to authenticated;

create policy "candidato_contacto: el dueño lee el suyo"
on public.candidato_contacto for select to authenticated
using ((select privado.es_candidato_dueno(candidato_id)));
create policy "candidato_contacto: admin lee todos"
on public.candidato_contacto for select to authenticated
using ((select privado.es_admin()));
create policy "candidato_contacto: el dueño lo agrega"
on public.candidato_contacto for insert to authenticated
with check ((select privado.es_candidato_dueno(candidato_id)));
create policy "candidato_contacto: el dueño lo cambia"
on public.candidato_contacto for update to authenticated
using ((select privado.es_candidato_dueno(candidato_id)))
with check ((select privado.es_candidato_dueno(candidato_id)));
