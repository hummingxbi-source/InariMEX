-- Parte C: velocidad y errores que ven las personas (RNF-10, RNF-53). Ver D-126.
-- Todo son conteos: no se guarda quién fue, ni su conexión, ni su dispositivo.

-- Cuántas veces se midió cada cosa, por día, pantalla y tramo. Con los tramos sale el percentil 75 sin
-- guardar un renglón por visita. Anchos: LCP 100 ms, INP 20 ms, CLS 0.01. El tramo 100 es "eso o más".
create table public.medidas_web (
  dia date not null,
  que text not null check (que in ('LCP', 'INP', 'CLS')),
  ruta text not null check (char_length(ruta) between 1 and 80),
  tramo smallint not null check (tramo between 1 and 100),
  cuantas integer not null default 1,
  primary key (dia, que, ruta, tramo)
);
comment on table public.medidas_web is 'Parte C. Velocidad real de las pantallas. Se borra a los 28 días.';

create table public.errores_app (
  -- De la pantalla y el texto: el mismo error se cuenta, no se repite.
  huella text primary key check (huella ~ '^[0-9a-f]{64}$'),
  ruta text not null check (char_length(ruta) between 1 and 80),
  -- El Worker ya le quitó correos, teléfonos y demás (D-118).
  texto text not null check (char_length(texto) between 1 and 300),
  donde text check (char_length(donde) <= 120),
  cuantos integer not null default 1,
  primera_vez timestamptz not null default now(),
  ultima_vez timestamptz not null default now()
);
comment on table public.errores_app is
  'Parte C. Errores en el navegador de las personas. Se borran a los 30 días de no verse.';

alter table public.medidas_web enable row level security;
alter table public.errores_app enable row level security;
revoke all on public.medidas_web, public.errores_app from public, anon, authenticated, service_role;

-- La llama el Worker con la llave de servicio, porque también mide a quien no tiene cuenta. Cualquiera
-- puede mandar datos falsos, así que hay topes: 200 pantallas por día y 300 errores distintos.
create function public.anotar_medicion(p_ruta text, p_medidas jsonb, p_texto text default null, p_donde text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoy constant date := (now() at time zone 'America/Mexico_City')::date;
  v_ruta text := p_ruta;
  v_huella constant text := encode(sha256(convert_to(p_ruta || E'\n' || p_texto, 'UTF8')), 'hex');
begin
  delete from public.medidas_web where dia < hoy - 27;
  delete from public.errores_app where ultima_vez < now() - interval '30 days';

  if not exists (select 1 from public.medidas_web where dia = hoy and ruta = p_ruta)
     and (select count(distinct ruta) from public.medidas_web where dia = hoy) >= 200 then
    v_ruta := 'otras';
  end if;
  insert into public.medidas_web as m (dia, que, ruta, tramo)
  select hoy, x.que, v_ruta,
         least(greatest(ceil(x.valor / case x.que when 'LCP' then 100 when 'INP' then 20 else 0.01 end), 1), 100)
    from (select distinct on (que) que, valor
            from jsonb_to_recordset(p_medidas) as r(que text, valor numeric) order by que) x
  on conflict (dia, que, ruta, tramo) do update set cuantas = m.cuantas + 1;

  if p_texto is null then return; end if;
  update public.errores_app
     set cuantos = cuantos + 1, ultima_vez = now(), donde = coalesce(p_donde, donde)
   where huella = v_huella;
  if not found and (select count(*) from public.errores_app) < 300 then
    insert into public.errores_app as e (huella, ruta, texto, donde)
    values (v_huella, p_ruta, p_texto, p_donde)
    on conflict (huella) do update set cuantos = e.cuantos + 1, ultima_vez = now();
  end if;
end;
$$;

-- El percentil 75: el final del tramo donde se junta el 75 % de las medidas.
create function privado.p75_de_medidas(p_que text, p_ruta text default null)
returns table (p75 numeric, cuantas bigint)
language sql
stable
set search_path = ''
as $$
  with por_tramo as (
    select m.tramo, sum(m.cuantas) as n from public.medidas_web m
     where m.que = p_que and (p_ruta is null or m.ruta = p_ruta)
     group by m.tramo
  ), acumulado as (
    select t.tramo, sum(t.n) over (order by t.tramo) as van, sum(t.n) over () as total from por_tramo t
  )
  select min(a.tramo) filter (where a.van >= a.total * 0.75)
           * case p_que when 'LCP' then 100 when 'INP' then 20 else 0.01 end,
         coalesce(max(a.total), 0)::bigint
    from acumulado a
$$;

create function public.salud_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'velocidad', (
      select jsonb_agg(jsonb_build_object('que', q.que, 'p75', p.p75, 'cuantas', p.cuantas) order by q.orden)
        from (values ('LCP', 1), ('INP', 2), ('CLS', 3)) q(que, orden)
        cross join lateral privado.p75_de_medidas(q.que) p),
    -- Con menos de 10 visitas, una sola persona con mala señal la haría ver lenta.
    'lentas', (
      select coalesce(jsonb_agg(jsonb_build_object('ruta', l.ruta, 'p75', l.p75, 'cuantas', l.cuantas)
                                order by l.p75 desc, l.ruta), '[]')
        from (select r.ruta, p.p75, p.cuantas
                from (select distinct m.ruta from public.medidas_web m where m.que = 'LCP') r
                cross join lateral privado.p75_de_medidas('LCP', r.ruta) p
               where p.p75 > 2500 and p.cuantas >= 10
               order by p.p75 desc, r.ruta limit 10) l),
    'errores', (
      select coalesce(jsonb_agg(jsonb_build_object('ruta', e.ruta, 'texto', e.texto, 'donde', e.donde,
                                                   'cuantos', e.cuantos, 'ultima_vez', e.ultima_vez)
                                order by e.ultima_vez desc, e.huella), '[]')
        from (select * from public.errores_app order by ultima_vez desc, huella limit 30) e),
    'correos', jsonb_build_object(
      -- Salen cada minuto: 15 minutos de espera quieren decir que algo se detuvo.
      'atrasados', (select count(*) from public.correo_outbox c
                     where c.estado in ('pendiente', 'enviando') and c.enviar_desde < now() - interval '15 minutes'),
      'fallidos', (
        select coalesce(jsonb_agg(jsonb_build_object('motivo', f.motivo, 'cuantos', f.cuantos)
                                  order by f.cuantos desc, f.motivo), '[]')
          from (select coalesce(c.ultimo_error, 'sin_respuesta') as motivo, count(*) as cuantos
                  from public.correo_outbox c
                 where c.estado = 'fallido' and c.terminado_en > now() - interval '7 days' group by 1) f),
      'bloqueados', (select count(*) from public.correos_bloqueados))
  );
end;
$$;

revoke all on function public.anotar_medicion(text, jsonb, text, text), privado.p75_de_medidas(text, text),
  public.salud_admin() from public, anon, authenticated, service_role;
grant execute on function public.anotar_medicion(text, jsonb, text, text) to service_role;
grant execute on function public.salud_admin() to authenticated;
