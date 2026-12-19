-- Parte B · Fase 0: `empresas` pasa a llamarse `organizaciones` y `empresa_miembros`, `miembros`
-- (PEDIDOS-DE-B-PARA-A-Y-C, 2.1; D-061). Va primero: las demás migraciones de la fase ya usan estos
-- nombres. Toca columnas de C (`postulaciones`) y la función mis_postulaciones de A; solo el nombre.
--
-- Al renombrar, Postgres ajusta solo las llaves, los índices, las políticas y los disparadores. El
-- texto de las funciones no, así que aquí se vuelven a crear las que los mencionan.
-- `postularme`, `cambiar_estado_postulacion` y `reglas_vacante` se vuelven a crear más adelante,
-- porque además cambian.

alter table public.empresas rename to organizaciones;
alter table public.empresa_miembros rename to miembros;
alter table public.miembros rename column empresa_id to organizacion_id;
alter table public.vacantes rename column empresa_id to organizacion_id;
alter table public.postulaciones rename column empresa_id to organizacion_id;

-- Los nombres de restricciones, índices, disparadores y políticas también, para no dejar dos idiomas.
do $$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass as tabla, c.conname as viejo
      from pg_catalog.pg_constraint c
     where c.conrelid in ('public.organizaciones'::regclass, 'public.miembros'::regclass,
                          'public.vacantes'::regclass, 'public.postulaciones'::regclass)
       and c.conname like '%empresa%'
  loop
    execute format('alter table %s rename constraint %I to %I', r.tabla, r.viejo,
      replace(replace(replace(r.viejo, 'empresa_miembros', 'miembros'), 'empresas', 'organizaciones'),
              'empresa_id', 'organizacion_id'));
  end loop;
  for r in
    select t.tgrelid::regclass as tabla, t.tgname as viejo
      from pg_catalog.pg_trigger t
     where t.tgrelid in ('public.organizaciones'::regclass, 'public.miembros'::regclass)
       and not t.tgisinternal and t.tgname like '%empresa%'
  loop
    execute format('alter trigger %I on %s rename to %I', r.viejo, r.tabla,
      replace(replace(r.viejo, 'empresa_miembros', 'miembros'), 'empresas', 'organizaciones'));
  end loop;
  for r in
    select p.polrelid::regclass as tabla, p.polname as viejo
      from pg_catalog.pg_policy p
     where p.polrelid in ('public.organizaciones'::regclass, 'public.miembros'::regclass)
  loop
    execute format('alter policy %I on %s rename to %I', r.viejo, r.tabla,
      replace(replace(r.viejo, 'empresa_miembros:', 'miembros:'), 'empresas:', 'organizaciones:'));
  end loop;
end;
$$;
alter index public.vacantes_empresa rename to vacantes_organizacion;
alter index public.postulaciones_empresa rename to postulaciones_organizacion;

---------------------------------------------------------------------------------------------------
-- Funciones: nombre nuevo (las políticas que las usan lo siguen solas) y después su texto.
---------------------------------------------------------------------------------------------------
alter function privado.mi_empresa() rename to mi_organizacion;
alter function privado.mi_empresa_ve(uuid) rename to veo_al_candidato;
alter function privado.dueno_al_crear_empresa() rename to dueno_al_crear_organizacion;
alter function privado.limite_vacantes_por_empresa() rename to limite_vacantes_por_organizacion;

-- Estas dos reciben el id con otro nombre, así que se crean de nuevo. La política que usaba la
-- primera se vuelve a crear en la siguiente migración, con las pausas.
drop policy "organizaciones: candidatos leen las que tienen vacante publicada" on public.organizaciones;
drop function privado.empresa_con_vacante_publicada(uuid);
drop function privado.puede_ver_perfil(uuid, uuid);

create or replace function privado.mi_organizacion()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.organizacion_id
    from public.miembros m
   where m.perfil_id = auth.uid()
     and privado.rol_actual() = 'empresa'
$$;

create or replace function privado.dueno_al_crear_organizacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    insert into public.miembros (organizacion_id, perfil_id, rol)
    values (new.id, auth.uid(), 'dueno');
  end if;
  return new;
end;
$$;

create or replace function privado.limite_vacantes_por_organizacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.vacantes
       where organizacion_id = new.organizacion_id and estado not in ('cerrada', 'vencida')) >= 100 then
    raise exception 'Límite de vacantes alcanzado' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function privado.cuidar_postulacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.candidato_id is distinct from old.candidato_id
     or new.vacante_id is distinct from old.vacante_id
     or new.organizacion_id is distinct from old.organizacion_id
     or new.coincidencia is distinct from old.coincidencia
     or new.creado_en is distinct from old.creado_en then
    raise exception 'Esos datos de la postulación no se cambian'
      using errcode = 'insufficient_privilege';
  end if;

  if new.estado is distinct from old.estado
     and coalesce(current_setting('inarimex.cambiando_estado_postulacion', true), '') <> 'si' then
    raise exception 'El estado solo se cambia con cambiar_estado_postulacion'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

create function privado.puede_ver_perfil(p_organizacion_id uuid, p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_organizacion_id is not null
     and p_candidato_id is not null
     and exists (
       select 1
         from public.postulaciones p
        where p.organizacion_id = p_organizacion_id
          and p.candidato_id = p_candidato_id
          and p.estado <> 'retirada'
     )
$$;

create or replace function privado.veo_al_candidato(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.rol_actual() = 'empresa'
     and privado.puede_ver_perfil(privado.mi_organizacion(), p_candidato_id)
$$;

create or replace function public.mis_postulaciones()
returns table(id uuid, vacante_id uuid, estado text, coincidencia smallint, creado_en timestamptz, actualizado_en timestamptz, titulo text, empresa_nombre text, municipio text, sueldo_min integer, sueldo_max integer, turno text, vacante_abierta boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.vacante_id,
    p.estado,
    p.coincidencia,
    p.creado_en,
    p.actualizado_en,
    v.titulo,
    e.nombre_comercial,
    v.municipio,
    v.sueldo_min,
    v.sueldo_max,
    v.turno,
    coalesce(v.estado = 'publicada' and v.vence_en > now(), false)
  from public.postulaciones p
  join public.vacantes v on v.id = p.vacante_id
  join public.organizaciones e on e.id = p.organizacion_id
  where p.candidato_id = auth.uid()
    and privado.rol_actual() = 'candidato'
  order by p.actualizado_en desc
$$;

revoke all on function privado.puede_ver_perfil(uuid, uuid) from public, anon, authenticated, service_role;
