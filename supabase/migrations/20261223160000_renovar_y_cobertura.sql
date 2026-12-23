-- Parte B · Fase 2 (RF-21 y RF-22). Renovar por 30 días una vacante publicada o pausada, y guardar
-- al cerrar si se cubrió dentro de InariMex (dato para métricas). No toca tablas de otras partes.

-- Dato de métricas (RF-22): null mientras no se cierra; al cerrar, si se cubrió con InariMex.
alter table public.vacantes
  add column if not exists cubierta_en_inarimex boolean;

comment on column public.vacantes.cubierta_en_inarimex is
  'Parte B. Al cerrar: si la vacante se cubrió con un candidato de InariMex. Null mientras no se cierra.';

-- El equipo puede marcarla al cerrar; la política de edición ya limita a dueño y encargado.
grant update (cubierta_en_inarimex) on public.vacantes to authenticated;

-- RF-21 · Renovar 30 días. Extiende la vigencia de una vacante publicada o pausada del equipo,
-- aunque ya se vea vencida (sigue en estado 'publicada'). El reclutador no puede; igual que publicar.
create or replace function public.renovar_vacante(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  nueva timestamptz;
begin
  if not privado.atiendo_vacante(p_id) then
    raise exception 'La vacante no es de tu equipo'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if privado.mi_rol_en_organizacion() = 'reclutador' then
    raise exception 'Tu rol no puede renovar la vacante'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  update public.vacantes
     set vence_en = now() + interval '30 days'
   where id = p_id and estado in ('publicada', 'pausada')
   returning vence_en into nueva;
  if nueva is null then
    raise exception 'Solo se renueva una vacante publicada o pausada'
      using errcode = 'check_violation', hint = 'no_renovable';
  end if;
  return nueva;
end;
$$;

revoke all on function public.renovar_vacante(uuid) from public, anon;
grant execute on function public.renovar_vacante(uuid) to authenticated;
