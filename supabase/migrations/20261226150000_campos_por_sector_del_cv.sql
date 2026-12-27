-- Parte A · campos por sector en el CV (D-052, VACANTES-POR-SECTOR, D-134).
--
-- Mismas claves que `vacantes.campos_sector`, para poder compararlos. Zod valida cada campo
-- (packages/esquemas/src/candidato-sector.ts); aquí solo se cuida la forma, como en la vacante.
-- No llevan datos de contacto. La empresa no los ve todavía: `abrir_cv` elige sus columnas.

alter table public.candidatos
  add column campos_sector jsonb not null default '{}'::jsonb
    check (jsonb_typeof(campos_sector) = 'object' and pg_column_size(campos_sector) <= 4000);

comment on column public.candidatos.campos_sector is
  'Lo propio de su sector: guardias, áreas, niveles, materias… Vacío si no lo ha llenado.';

grant update (campos_sector) on public.candidatos to authenticated;

-- Al cambiar de sector, lo del anterior ya no aplica: un cocinero no cubre guardias 12 x 36.
create function privado.limpiar_campos_de_otro_sector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.campos_sector = old.campos_sector then
    new.campos_sector := '{}'::jsonb;
  end if;
  return new;
end;
$$;
revoke all on function privado.limpiar_campos_de_otro_sector() from public, anon, authenticated, service_role;

create trigger candidatos_campos_de_otro_sector
before update of sector on public.candidatos
for each row when (new.sector is distinct from old.sector)
execute function privado.limpiar_campos_de_otro_sector();
