-- Parte C: tablero del panel (RF-80). Ver D-094. Solo cantidades, ningún dato de personas.

-- "Empresa activa": verificada y con al menos una vacante que los candidatos ven hoy.
-- "Candidato": cuenta con su correo confirmado que no está suspendida.
create function public.tablero_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Mexico_City')::date;
  r jsonb;
begin
  perform privado.exigir_admin();
  with visibles as materialized (
    select v.organizacion_id, v.sector
      from public.vacantes v
      join public.organizaciones o on o.id = v.organizacion_id
     where v.estado = 'publicada' and v.estado_seguridad = 'normal' and v.vence_en > now()
       and o.estado_verificacion = 'verificada'
       and v.sucursal_id not in (select privado.sucursales_ocultas())
  ), candidatos as materialized (
    select (p.creado_en at time zone 'America/Mexico_City')::date as dia
      from public.perfiles p join auth.users u on u.id = p.id
     where p.rol = 'candidato' and p.estado = 'activo' and u.email_confirmed_at is not null
  ), dias as (
    select hoy - n as dia from generate_series(0, 29) n
  ), empresas_dia as (
    select (o.creado_en at time zone 'America/Mexico_City')::date as dia, count(*) as n
      from public.organizaciones o where o.creado_en > now() - interval '32 days' group by 1
  ), postulaciones_dia as (
    select (p.creado_en at time zone 'America/Mexico_City')::date as dia, count(*) as n
      from public.postulaciones p where p.creado_en > now() - interval '32 days' group by 1
  ), candidatos_dia as (
    select c.dia, count(*) as n from candidatos c where c.dia > hoy - 30 group by 1
  )
  select jsonb_build_object(
    'empresas_activas', (select count(distinct v.organizacion_id) from visibles v),
    'candidatos', (select count(*) from candidatos),
    'meta_empresas', privado.ajuste_numero('metas.empresas_activas', 3)::int,
    'meta_candidatos', privado.ajuste_numero('metas.candidatos', 50)::int,
    'postulaciones', (select count(*) from public.postulaciones),
    'vacantes_por_sector', jsonb_build_object(
      'salud', (select count(*) from visibles v where v.sector = 'salud'),
      'restaurantes', (select count(*) from visibles v where v.sector = 'restaurantes'),
      'escuelas', (select count(*) from visibles v where v.sector = 'escuelas')),
    'dias', (
      select jsonb_agg(jsonb_build_object('dia', d.dia, 'candidatos', coalesce(c.n, 0),
               'empresas', coalesce(e.n, 0), 'postulaciones', coalesce(p.n, 0)) order by d.dia)
        from dias d
        left join candidatos_dia c on c.dia = d.dia
        left join empresas_dia e on e.dia = d.dia
        left join postulaciones_dia p on p.dia = d.dia)
  ) into r;
  return r;
end;
$$;

-- Solo toca la meta que cambió, para que la bitácora no anote cambios que no hubo.
create function public.poner_metas(p_empresas int, p_candidatos int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m record;
begin
  perform privado.exigir_admin();
  if p_empresas is null or p_candidatos is null
     or p_empresas not between 1 and 1000000 or p_candidatos not between 1 and 1000000 then
    raise exception 'Meta inválida' using errcode = 'check_violation', hint = 'meta_invalida';
  end if;
  for m in select * from (values
    ('metas.empresas_activas', p_empresas, 3, 'Meta de empresas activas del tablero (RF-80)'),
    ('metas.candidatos', p_candidatos, 50, 'Meta de candidatos del tablero (RF-80)')
  ) as x (clave, valor, inicial, descripcion) loop
    continue when privado.ajuste_numero(m.clave, m.inicial) = m.valor;
    update public.config c set valor = to_jsonb(m.valor) where c.clave = m.clave;
    if not found then
      insert into public.config (clave, valor, descripcion) values (m.clave, to_jsonb(m.valor), m.descripcion);
    end if;
  end loop;
end;
$$;

revoke all on function public.tablero_admin(), public.poner_metas(int, int)
  from public, anon, authenticated, service_role;
grant execute on function public.tablero_admin(), public.poner_metas(int, int) to authenticated;
