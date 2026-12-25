-- Parte A · código postal y colonia del candidato (RF-108, D-049, D-132).
--
-- Van aparte de `candidatos` por la misma razón que el celular (RN-29): la empresa lee el CV con
-- abrir_cv y no debe ver dónde vive la persona, solo a qué distancia queda cuando se calcule.
-- No se guarda calle ni número. Los dos datos son opcionales; borrarlos los deja en nulo.

create table public.candidato_ubicacion (
  candidato_id uuid primary key references public.candidatos (perfil_id) on delete cascade,
  codigo_postal text check (codigo_postal ~ '^[0-9]{5}$'),
  colonia text check (char_length(colonia) <= 120 and char_length(btrim(colonia)) >= 2),
  actualizado_en timestamptz not null default now()
);

comment on table public.candidato_ubicacion is
  'Parte A. Código postal y colonia del candidato, para la distancia (RF-108). La empresa no lee esta tabla.';

create trigger candidato_ubicacion_actualizado_en
before update on public.candidato_ubicacion
for each row execute function privado.tocar_actualizado_en();

alter table public.candidato_ubicacion enable row level security;
revoke all on public.candidato_ubicacion from anon, authenticated;
grant select, insert (candidato_id, codigo_postal, colonia), update (candidato_id, codigo_postal, colonia)
  on public.candidato_ubicacion to authenticated;

create policy "candidato_ubicacion: el dueño lee la suya"
on public.candidato_ubicacion for select to authenticated
using ((select privado.es_candidato_dueno(candidato_id)));
create policy "candidato_ubicacion: admin lee todas"
on public.candidato_ubicacion for select to authenticated
using ((select privado.es_admin()));
create policy "candidato_ubicacion: el dueño la agrega"
on public.candidato_ubicacion for insert to authenticated
with check ((select privado.es_candidato_dueno(candidato_id)));
create policy "candidato_ubicacion: el dueño la cambia"
on public.candidato_ubicacion for update to authenticated
using ((select privado.es_candidato_dueno(candidato_id)))
with check ((select privado.es_candidato_dueno(candidato_id)));
