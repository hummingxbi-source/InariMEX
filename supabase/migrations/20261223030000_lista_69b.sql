-- Parte C: cruce de los RFC con la lista del artículo 69-B del SAT (RF-98, EMPRESA-CIERRE 2.1 y 2.3).
-- Una tarea semanal la descarga. Ver D-087. Es un dato público; aun así se guarda sin nombres.

create table public.lista_69b (
  rfc text primary key check (char_length(rfc) in (12, 13)),
  -- Los que aclararon su situación o ganaron el juicio no se guardan.
  situacion text not null check (situacion in ('presunto', 'definitivo')),
  -- Desde cuándo la app lo ve en esa situación.
  desde timestamptz not null default now()
);
comment on table public.lista_69b is
  'Parte C. RFC presuntos y definitivos de la lista 69-B del SAT. Solo administradores.';

create table public.lista_69b_estado (
  id boolean primary key default true check (id),
  -- Fecha de corte como la escribe el SAT: "30 de noviembre de 2026".
  corte text check (char_length(corte) <= 60),
  etag text check (char_length(etag) <= 200),
  registros integer not null,
  cargada_en timestamptz not null default now(),
  -- Última vez que se comprobó que es la vigente, aunque no haya cambiado.
  revisada_en timestamptz not null default now()
);
comment on table public.lista_69b_estado is 'Parte C. Qué versión de la lista 69-B tenemos. Un solo renglón.';

alter table public.lista_69b enable row level security;
alter table public.lista_69b_estado enable row level security;
revoke all on public.lista_69b, public.lista_69b_estado from public, anon, authenticated, service_role;
grant select on public.lista_69b, public.lista_69b_estado to authenticated;
create policy "lista_69b: admin lee" on public.lista_69b
  for select to authenticated using ((select privado.es_admin()));
create policy "lista_69b_estado: admin lee" on public.lista_69b_estado
  for select to authenticated using ((select privado.es_admin()));

-- La versión que ya tenemos, para no descargar lo mismo. Nulo si no hay ninguna.
create function public.version_lista_69b()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select e.etag from public.lista_69b_estado e
$$;

create function public.lista_69b_sin_cambios()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.lista_69b_estado set revisada_en = now() where id
$$;

create function public.guardar_lista_69b(
  p_etag text,
  p_corte text,
  p_presuntos text[],
  p_definitivos text[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  antes integer := (select count(*) from public.lista_69b);
  total integer;
begin
  select count(distinct x.rfc) into total from unnest(p_presuntos || p_definitivos) as x (rfc);
  -- Un archivo cortado dejaría pasar como limpias a empresas que sí están: mejor quedarse con el anterior.
  if total < 1000 or total < antes * 0.8 then
    raise exception 'La lista llegó incompleta' using errcode = 'check_violation', hint = 'lista_incompleta';
  end if;

  delete from public.lista_69b l where l.rfc <> all (p_presuntos || p_definitivos);
  -- Si un RFC viene dos veces, gana lo más grave.
  insert into public.lista_69b as l (rfc, situacion)
  select x.rfc, min(x.situacion)
    from (select unnest(p_definitivos) as rfc, 'definitivo' as situacion
          union all select unnest(p_presuntos), 'presunto') x
   group by x.rfc
  on conflict (rfc) do update set situacion = excluded.situacion, desde = now()
   where l.situacion <> excluded.situacion;

  insert into public.lista_69b_estado (corte, etag, registros) values (p_corte, p_etag, total)
  on conflict (id) do update set corte = excluded.corte, etag = excluded.etag,
    registros = excluded.registros, cargada_en = now(), revisada_en = now();
  perform privado.registrar_auditoria('lista_69b.cargar', null, null, jsonb_build_object('registros', total));
  return total;
end;
$$;

-- Empresas verificadas que están en la lista y nadie ha revisado desde que aparecieron o cambiaron de
-- situación. Cuenta como revisión aprobar la empresa o ese RFC, o anotar `lista_69b`.
create function public.coincidencias_69b(p_organizacion_id uuid default null)
returns table (organizacion_id uuid, empresa text, rfc text, situacion text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
  select o.id, o.nombre_comercial, r.rfc, l.situacion
    from public.organizacion_rfc r
    join public.lista_69b l on l.rfc = r.rfc
    join public.organizaciones o on o.id = r.organizacion_id
   where r.estado = 'verificado' and o.estado_verificacion = 'verificada'
     and o.estado_seguridad in ('normal', 'pausada')
     and (p_organizacion_id is null or o.id = p_organizacion_id)
     and not exists (
       select 1 from public.verificaciones v
        where v.organizacion_id = o.id and v.creado_en >= l.desde and v.resultado = 'aprobada'
          and (v.tipo = 'lista_69b'
               or (v.tipo = 'resolucion' and v.sucursal_id is null and (v.rfc_id is null or v.rfc_id = r.id)))
     )
   order by l.situacion, o.nombre_comercial, r.rfc
   limit 100;
end;
$$;

revoke all on function public.version_lista_69b(), public.lista_69b_sin_cambios(),
  public.guardar_lista_69b(text, text, text[], text[]), public.coincidencias_69b(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.version_lista_69b(), public.lista_69b_sin_cambios(),
  public.guardar_lista_69b(text, text, text[], text[]) to service_role;
grant execute on function public.coincidencias_69b(uuid) to authenticated;
