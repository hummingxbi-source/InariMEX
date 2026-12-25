-- Parte B · Fase 4: el registro de quién abrió qué CV (EMPRESA-CIERRE 4.4, regla 11; ARQUITECTURA
-- 6.1 "Quién abrió qué CV: solo el dueño"). La tabla `vistas_perfil` ya se llena sola cuando alguien
-- abre un CV (Fase 0) y ya tiene su política de lectura para el dueño. Aquí va solo la consulta del
-- reporte: arma los nombres (candidato, quién lo abrió y de qué sucursal), que viven en tablas con
-- su propia RLS, con una función `security definer` acotada al dueño, igual que `buscar_talento`.
--
-- No trae contacto del candidato: solo su nombre, quién lo abrió, la sucursal, el origen y cuándo.

create function public.cv_abiertos(p_pagina integer default 0)
returns table (
  id bigint,
  candidato_id uuid,
  candidato text,
  -- Quién lo abrió. Null si esa persona ya salió de la empresa (la vista se conserva).
  quien text,
  sucursal text,
  -- 'postulacion' = se abrió desde la bandeja; 'base' = desde la base de talentos.
  origen text,
  creado_en timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    vp.id,
    vp.candidato_id,
    cand.nombre,
    quien.nombre,
    suc.nombre_corto,
    vp.origen,
    vp.creado_en
  from public.vistas_perfil vp
  left join public.perfiles cand on cand.id = vp.candidato_id
  left join public.perfiles quien on quien.id = vp.usuario_id
  left join public.sucursales suc on suc.id = vp.sucursal_id
  where vp.organizacion_id = (select privado.mi_organizacion())
    and (select privado.mi_rol_en_organizacion()) = 'dueno'
  order by vp.creado_en desc
  limit 30 offset greatest(0, coalesce(p_pagina, 0)) * 30
$$;

comment on function public.cv_abiertos(integer) is
  'Parte B. Registro de quién abrió qué CV (EMPRESA-CIERRE 4.4, regla 11). Solo el dueño; sin contacto.';

revoke all on function public.cv_abiertos(integer) from public, anon, authenticated, service_role;
grant execute on function public.cv_abiertos(integer) to authenticated;
