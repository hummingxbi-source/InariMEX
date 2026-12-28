-- Parte C: hasta dónde llegan los candidatos y las empresas que se registran (RNF-54). Ver D-152.
-- Solo cantidades, contadas de lo que la app ya guarda: no se rastrea a nadie.

-- Cada quien cuenta en el paso más lejano al que llegó y en todos los anteriores. Así un paso nunca
-- tiene más que el de antes, aunque alguien edite su CV después de postularse.
-- `p_dias`: solo quienes se registraron en esos días; nulo es desde el inicio.
create function public.embudos_admin(p_dias int default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  desde timestamptz := case when p_dias is null then '-infinity' else now() - make_interval(days => p_dias) end;
  r jsonb;
begin
  perform privado.exigir_admin();
  with avances as (
    select p.candidato_id, p.organizacion_id,
           bool_or(e.a_estado = 'entrevista') as entrevista, bool_or(e.a_estado = 'contratado') as contratado
      from public.postulaciones p left join public.postulacion_eventos e on e.postulacion_id = p.id
     group by p.candidato_id, p.organizacion_id
  ), candidatos as (
    select case
        when exists (select 1 from avances a where a.candidato_id = p.id and a.contratado) then 6
        when exists (select 1 from avances a where a.candidato_id = p.id and a.entrevista) then 5
        when exists (select 1 from avances a where a.candidato_id = p.id) then 4
        -- CV completo: lo mismo que calcularProgreso() en server/dominios/candidato/servicios/cv.ts.
        when p.nombre is not null and k.celular is not null
         and c.municipio is not null and c.sector is not null and c.puesto_deseado is not null
         and (c.sin_experiencia or exists (select 1 from public.experiencias x where x.candidato_id = p.id))
         and exists (select 1 from public.formaciones f where f.candidato_id = p.id)
         and cardinality(c.turnos) > 0 and c.disponibilidad is not null and c.traslado_min is not null then 3
        when u.email_confirmed_at is not null then 2
        else 1 end as paso
      from public.perfiles p
      join auth.users u on u.id = p.id
      left join public.candidatos c on c.perfil_id = p.id
      left join public.candidato_contacto k on k.candidato_id = p.id
     where p.rol = 'candidato' and p.estado = 'activo' and p.creado_en >= desde
  ), empresas as (
    select case
        when exists (select 1 from avances a where a.organizacion_id = o.id and a.contratado) then 6
        when exists (select 1 from avances a where a.organizacion_id = o.id and a.entrevista) then 5
        when exists (select 1 from avances a where a.organizacion_id = o.id) then 4
        when exists (select 1 from public.vacantes v where v.organizacion_id = o.id and v.publicada_en is not null) then 3
        when o.estado_verificacion = 'verificada' then 2
        else 1 end as paso
      from public.organizaciones o
     where o.estado_seguridad <> 'suspendida' and o.creado_en >= desde
  )
  select jsonb_build_object(
    'candidatos', (select jsonb_agg((select count(*) from candidatos c where c.paso >= n) order by n) from generate_series(1, 6) n),
    'empresas', (select jsonb_agg((select count(*) from empresas e where e.paso >= n) order by n) from generate_series(1, 6) n)
  ) into r;
  return r;
end;
$$;
revoke all on function public.embudos_admin(int) from public, anon, authenticated, service_role;
grant execute on function public.embudos_admin(int) to authenticated;
