-- Parte C: un recordatorio al día de lo que lleva más de 1 día hábil en el panel (NT-19). Ver D-156.

-- Cuándo se cumple 1 día hábil. Lo que llega en fin de semana cuenta desde el lunes a las 0:00. Los
-- días festivos no se descuentan. Misma regla que `pasoElPlazo` en features/admin/textos.ts.
create function privado.plazo_de_un_dia_habil(p_desde timestamptz)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  t timestamp := p_desde at time zone 'America/Mexico_City';
begin
  if extract(isodow from t) >= 6 then
    t := date_trunc('week', t) + interval '7 days';
  end if;
  t := t + case when extract(isodow from t) = 5 then interval '3 days' else interval '1 day' end;
  return t at time zone 'America/Mexico_City';
end;
$$;

-- `avisos_admin` guarda cuándo se avisó de cada cosa: de ahí se cuenta. `p_ahora` es para las pruebas.
create function public.recordar_atrasos(p_ahora timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  aqui timestamp := p_ahora at time zone 'America/Mexico_City';
  ref text := 'atrasos:' || aqui::date;
  cuantas integer;
  viejas jsonb;
begin
  -- De lunes a viernes, por la mañana.
  if extract(isodow from aqui) >= 6 or extract(hour from aqui) not between 8 and 11 then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('recordar_atrasos', 0));
  -- Uno al día.
  if exists (select 1 from public.correo_outbox c where c.tipo = 'pendientes_admin' and c.referencia = ref) then
    return 0;
  end if;

  select count(*), jsonb_agg(jsonb_build_object('tipo', x.tipo, 'empresa', x.empresa) order by x.n) filter (where x.n <= 100)
    into cuantas, viejas
    from (select p.tipo, p.empresa,
                 -- Los reportes de peligro primero; lo demás, de lo más viejo a lo más nuevo.
                 row_number() over (order by p.tipo <> 'reporte_peligro', a.avisado_en, p.empresa, p.clave) as n
            from privado.pendientes_admin() p
            join public.avisos_admin a using (clave)
           where privado.plazo_de_un_dia_habil(a.avisado_en) <= p_ahora) x;
  if cuantas > 0 then
    perform privado.encolar_correo('pendientes_admin', u.id, null,
              jsonb_build_object('nuevas', viejas, 'total', cuantas, 'atrasadas', true), ref)
       from auth.users u
       join public.perfiles p on p.id = u.id
      where u.raw_app_meta_data ->> 'rol' = 'admin'
        and (u.banned_until is null or u.banned_until < now())
        and privado.frecuencia_de_avisos(u.id, 'administracion') <> 'nunca';
  end if;
  return cuantas;
end;
$$;

revoke all on function privado.plazo_de_un_dia_habil(timestamptz), public.recordar_atrasos(timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.recordar_atrasos(timestamptz) to service_role;
