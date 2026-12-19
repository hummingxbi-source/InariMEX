-- Parte A · Guardar vacantes (RF-37). Decisión D-030 en docs/DECISIONES.md.
--
-- El candidato guarda vacantes con un corazón y las ve en "Guardadas". Solo puede guardar una
-- vacante que puede ver (publicada y vigente, por la política de B en `vacantes`), y cada quien ve
-- y borra solo las suyas. Nadie más las lee: ni la empresa sabe quién guardó su vacante.

create table public.vacantes_guardadas (
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  vacante_id uuid not null references public.vacantes (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (candidato_id, vacante_id)
);

comment on table public.vacantes_guardadas is
  'Parte A. Vacantes que el candidato guardó (RF-37). Privado del candidato.';

create index vacantes_guardadas_vacante on public.vacantes_guardadas (vacante_id);

alter table public.vacantes_guardadas enable row level security;

create policy "vacantes_guardadas: el dueño lee las suyas"
on public.vacantes_guardadas for select to authenticated
using ((select privado.es_candidato_dueno(candidato_id)));

-- El `exists` corre con RLS de quien guarda: solo pasa si la vacante está publicada y vigente.
create policy "vacantes_guardadas: el dueño guarda una vacante que puede ver"
on public.vacantes_guardadas for insert to authenticated
with check (
  (select privado.es_candidato_dueno(candidato_id))
  and exists (select 1 from public.vacantes v where v.id = vacante_id)
);

create policy "vacantes_guardadas: el dueño quita las suyas"
on public.vacantes_guardadas for delete to authenticated
using ((select privado.es_candidato_dueno(candidato_id)));

revoke all on public.vacantes_guardadas from public, anon, authenticated, service_role;
grant select, insert, delete on public.vacantes_guardadas to authenticated;
