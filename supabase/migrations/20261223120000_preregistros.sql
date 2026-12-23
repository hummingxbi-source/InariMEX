-- Parte C · pre-registros de la landing (RF-84, RF-01, RF-02, RN-12). Ver D-097.
-- Se guarda solo lo necesario para reconocer a la persona y respetar su lugar: ni nombre ni celular.
-- El beneficio no se calcula aquí: los términos publicados lo asignan al terminar los 14 días.

create table public.preregistros_importados (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('candidato', 'empresa')),
  -- Orden de llegada en la landing.
  numero integer not null check (numero > 0),
  correo text not null check (correo = lower(btrim(correo)) and char_length(correo) between 3 and 254),
  -- Los términos ponen un tope de lugares por sector.
  sector text check (sector in ('salud', 'restaurantes', 'escuelas', 'otro')),
  -- La cuenta que abrió con ese correo. Si la borra, también se va su pre-registro.
  usuario_id uuid unique references auth.users (id) on delete cascade,
  activado_en timestamptz,
  importado_en timestamptz not null default now(),
  unique (tipo, numero),
  unique (tipo, correo),
  check ((usuario_id is null) = (activado_en is null))
);
comment on table public.preregistros_importados is
  'Parte C. Pre-registros de la landing. Se reconocen por el correo confirmado de la cuenta.';

alter table public.preregistros_importados enable row level security;
revoke all on public.preregistros_importados from public, anon, authenticated, service_role;
grant select on public.preregistros_importados to authenticated;
create policy "preregistros: un administrador los lee" on public.preregistros_importados
  for select to authenticated using ((select privado.es_admin()));
create policy "preregistros: cada quien lee el suyo" on public.preregistros_importados
  for select to authenticated using (usuario_id = (select auth.uid()));

-- Solo cuenta un correo confirmado: si no, cualquiera se quedaría con el lugar de otra persona.
create function privado.reconocer_preregistro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.preregistros_importados p
     set usuario_id = new.id, activado_en = new.email_confirmed_at
   where p.correo = lower(new.email) and p.tipo = new.raw_app_meta_data ->> 'rol' and p.usuario_id is null
     and not exists (select 1 from public.preregistros_importados x where x.usuario_id = new.id);
  return new;
end;
$$;
create trigger reconocer_preregistro
after insert or update of email_confirmed_at, raw_app_meta_data on auth.users
for each row when (new.email_confirmed_at is not null)
execute function privado.reconocer_preregistro();

-- Todo o nada. Se puede repetir: los correos que ya estaban se quedan como están.
create function public.importar_preregistros(p_filas jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevos integer;
  reconocidos integer;
begin
  perform privado.exigir_admin();
  if jsonb_typeof(p_filas) is distinct from 'array' or jsonb_array_length(p_filas) not between 1 and 20000 then
    raise exception 'Lista inválida' using errcode = 'check_violation', hint = 'lista_invalida';
  end if;
  begin
    -- Un mismo correo cuenta una vez, con su primer número.
    insert into public.preregistros_importados (tipo, numero, correo, sector)
    select distinct on (f.tipo, lower(btrim(f.correo))) f.tipo, f.numero, lower(btrim(f.correo)), f.sector
      from jsonb_to_recordset(p_filas) as f (tipo text, numero integer, correo text, sector text)
     order by f.tipo, lower(btrim(f.correo)), f.numero
    on conflict (tipo, correo) do nothing;
    get diagnostics nuevos = row_count;
  exception when unique_violation then
    raise exception 'Un número ya es de otro correo' using errcode = 'check_violation', hint = 'numero_repetido';
  end;
  -- Quien ya tenía cuenta (la beta abre antes).
  update public.preregistros_importados p
     set usuario_id = u.id, activado_en = u.email_confirmed_at
    from auth.users u
   where p.usuario_id is null and lower(u.email) = p.correo and u.email_confirmed_at is not null
     and u.raw_app_meta_data ->> 'rol' = p.tipo
     and not exists (select 1 from public.preregistros_importados x where x.usuario_id = u.id);
  get diagnostics reconocidos = row_count;
  perform privado.registrar_auditoria('preregistros.importar', 'preregistros', null, jsonb_build_object('registros', nuevos));
  return jsonb_build_object('nuevos', nuevos, 'reconocidos', reconocidos);
end;
$$;

-- Para corregir un archivo equivocado. Al importar otra vez se vuelven a reconocer las cuentas.
create function public.vaciar_preregistros()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  borrados integer;
begin
  perform privado.exigir_admin();
  delete from public.preregistros_importados p where p.id > 0;
  get diagnostics borrados = row_count;
  perform privado.registrar_auditoria('preregistros.vaciar', 'preregistros', null, jsonb_build_object('registros', borrados));
  return borrados;
end;
$$;

create function public.resumen_preregistros()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return (
    select jsonb_build_object(
      'candidatos', count(*) filter (where p.tipo = 'candidato'),
      'candidatos_activados', count(p.usuario_id) filter (where p.tipo = 'candidato'),
      'empresas', count(*) filter (where p.tipo = 'empresa'),
      'empresas_activadas', count(p.usuario_id) filter (where p.tipo = 'empresa'))
      from public.preregistros_importados p);
end;
$$;

-- El aviso de privacidad promete borrar a quien no abra su cuenta en los 12 meses después del
-- lanzamiento (11 de febrero de 2027). Va con la limpieza diaria.
create function privado.borrar_preregistros_vencidos(p_ahora timestamptz default now())
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.preregistros_importados p
   where p.usuario_id is null and p_ahora >= timestamptz '2028-02-11 00:00 America/Mexico_City'
$$;

create or replace function public.terminar_limpieza(p_archivos integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  empresa uuid;
  duenos uuid[];
  borradas integer := 0;
  fallidas integer := 0;
begin
  perform privado.borrar_preregistros_vencidos();
  perform pg_advisory_xact_lock(hashtextextended('limpieza_de_datos', 0));
  for empresa in select x.id from privado.empresas_por_borrar() as x (id) loop
    begin
      -- Si un administrador la reactivó hace un instante, ya no está en la lista.
      perform 1 from public.organizaciones o where o.id = empresa for update;
      continue when not exists (select 1 from privado.empresas_por_borrar() as x (id) where x.id = empresa)
        or exists (select 1 from storage.objects f
                    where f.bucket_id in ('identificaciones', 'constancias-fiscales', 'logos-empresas')
                      and f.name like empresa::text || '/%');

      insert into public.empresas_cerradas (id, rfcs, historial, cerrada_en)
      select o.id,
             -- Solo los comprobados: cualquiera pudo escribir el RFC de otra empresa.
             coalesce((select array_agg(distinct r.rfc) from public.organizacion_rfc r
                        where r.organizacion_id = o.id and r.estado = 'verificado'), '{}'),
             coalesce((select jsonb_agg(jsonb_build_object(
                         'objeto', case when e.vacante_id is not null then 'vacante'
                                        when e.sucursal_id is not null then 'sucursal' else 'empresa' end,
                         'estado', e.a_estado, 'motivo', e.motivo, 'fecha', e.creado_en) order by e.id)
                         from public.seguridad_eventos e
                        where e.organizacion_id = o.id and e.a_estado in ('pausada', 'suspendida')), '[]'),
             o.cierre_solicitado_en
        from public.organizaciones o where o.id = empresa;

      select coalesce(array_agg(m.perfil_id), '{}') into duenos
        from public.miembros m where m.organizacion_id = empresa and m.rol = 'dueno';
      perform privado.registrar_auditoria('empresa.borrar', 'empresa', empresa::text,
        jsonb_build_object('cuentas', cardinality(duenos)));
      delete from public.organizaciones where id = empresa;
      delete from auth.users where id = any (duenos);
      borradas := borradas + 1;
    exception when others then
      raise warning 'limpieza: no se pudo borrar una empresa (%)', sqlstate;
      fallidas := fallidas + 1;
    end;
  end loop;

  if p_archivos > 0 then
    perform privado.registrar_auditoria('limpieza.archivos', null, null, jsonb_build_object('borrados', p_archivos));
  end if;
  return jsonb_build_object('archivos', p_archivos, 'empresas', borradas, 'fallidas', fallidas);
end;
$$;

revoke all on function
  privado.reconocer_preregistro(), privado.borrar_preregistros_vencidos(timestamptz),
  public.importar_preregistros(jsonb), public.vaciar_preregistros(), public.resumen_preregistros()
  from public, anon, authenticated, service_role;
grant execute on function
  public.importar_preregistros(jsonb), public.vaciar_preregistros(), public.resumen_preregistros()
  to authenticated;
