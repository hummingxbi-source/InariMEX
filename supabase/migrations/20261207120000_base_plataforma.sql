-- Parte C · esquema base de la plataforma.
-- Tablas: perfiles, auditoria, config. Ver docs/ARQUITECTURA.md, secciones 4, 6 y 9.
--
-- Reglas que este archivo deja fijas para las demás migraciones:
--   * Toda tabla de public lleva RLS (una prueba pgTAP falla si alguna no lo tiene).
--   * anon no tiene permisos sobre tablas: el visitante solo ve lo que el Worker decide.
--   * El rol del usuario sale de app_metadata del JWT, que solo el servidor puede escribir.
--   * Un administrador solo cuenta como tal con segundo factor (aal2).

-- Funciones de apoyo fuera de public para que la API no las exponga.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;
-- Las funciones nuevas de privado no se pueden ejecutar salvo permiso explícito.
alter default privileges in schema privado revoke execute on functions from public;

create type public.rol_usuario as enum ('candidato', 'empresa', 'admin');

-- Rol de quien hace la petición. Nunca se lee de user_metadata (lo edita el usuario).
create function privado.rol_actual()
returns public.rol_usuario
language sql
stable
security invoker
set search_path = ''
as $$
  select case auth.jwt() -> 'app_metadata' ->> 'rol'
    when 'candidato' then 'candidato'::public.rol_usuario
    when 'empresa' then 'empresa'::public.rol_usuario
    when 'admin' then 'admin'::public.rol_usuario
  end
$$;

-- Administrador con segundo factor verificado en esta sesión.
create function privado.es_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    privado.rol_actual() = 'admin' and auth.jwt() ->> 'aal' = 'aal2',
    false
  )
$$;

create function privado.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on all functions in schema privado from public;
grant execute on function privado.rol_actual(), privado.es_admin() to authenticated, service_role;

---------------------------------------------------------------------------------------------------
-- perfiles: un renglón por cuenta. El rol lo pone el servidor (app_metadata), nunca el navegador.
---------------------------------------------------------------------------------------------------
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  rol public.rol_usuario not null,
  nombre text check (char_length(nombre) between 1 and 120),
  estado text not null default 'activo' check (estado in ('activo', 'suspendido')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.perfiles is 'Parte C. Rol y estado de cada cuenta; el rol se copia de app_metadata.';

create trigger perfiles_actualizado_en
before update on public.perfiles
for each row execute function privado.tocar_actualizado_en();

alter table public.perfiles enable row level security;

revoke all on public.perfiles from anon, authenticated;
grant select on public.perfiles to authenticated;
-- El usuario solo puede cambiar su nombre; rol y estado son de administración.
grant update (nombre) on public.perfiles to authenticated;

create policy "perfiles: cada quien lee el suyo"
on public.perfiles for select to authenticated
using (id = (select auth.uid()));

create policy "perfiles: admin lee todos"
on public.perfiles for select to authenticated
using ((select privado.es_admin()));

create policy "perfiles: cada quien edita el suyo"
on public.perfiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Crea o actualiza el perfil cuando el servidor fija el rol en app_metadata.
create function privado.sincronizar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo_rol public.rol_usuario;
begin
  nuevo_rol := case new.raw_app_meta_data ->> 'rol'
    when 'candidato' then 'candidato'::public.rol_usuario
    when 'empresa' then 'empresa'::public.rol_usuario
    when 'admin' then 'admin'::public.rol_usuario
  end;

  if nuevo_rol is null then
    return new;
  end if;

  insert into public.perfiles (id, rol)
  values (new.id, nuevo_rol)
  on conflict (id) do update set rol = excluded.rol
  where public.perfiles.rol is distinct from excluded.rol;

  return new;
end;
$$;

revoke all on function privado.sincronizar_perfil() from public;

create trigger sincronizar_perfil
after insert or update of raw_app_meta_data on auth.users
for each row execute function privado.sincronizar_perfil();

---------------------------------------------------------------------------------------------------
-- auditoria: bitácora que no se puede editar ni borrar (RF-83). Solo admin la lee.
---------------------------------------------------------------------------------------------------
create table public.auditoria (
  id bigint generated always as identity primary key,
  ocurrio_en timestamptz not null default now(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_rol public.rol_usuario,
  accion text not null check (accion ~ '^[a-z][a-z0-9_.]{2,79}$'),
  recurso_tipo text check (char_length(recurso_tipo) <= 60),
  recurso_id text check (char_length(recurso_id) <= 80),
  detalle jsonb not null default '{}'::jsonb
);

comment on table public.auditoria is 'Parte C. Bitácora inmutable. Sin datos personales en detalle (RNF-38).';

create index auditoria_ocurrio_en on public.auditoria (ocurrio_en desc);
create index auditoria_actor on public.auditoria (actor_id, ocurrio_en desc);

alter table public.auditoria enable row level security;

revoke all on public.auditoria from anon, authenticated;
grant select on public.auditoria to authenticated;

create policy "auditoria: solo admin lee"
on public.auditoria for select to authenticated
using ((select privado.es_admin()));

-- Ni la llave de servicio puede cambiar o borrar la bitácora.
create function privado.bitacora_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'La bitácora de auditoría no se puede modificar'
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger auditoria_sin_cambios
before update or delete on public.auditoria
for each row execute function privado.bitacora_inmutable();

create trigger auditoria_sin_truncate
before truncate on public.auditoria
for each statement execute function privado.bitacora_inmutable();

-- Única forma de escribir en la bitácora. El actor sale de la sesión, no de quien llama.
create function privado.registrar_auditoria(
  p_accion text,
  p_recurso_tipo text default null,
  p_recurso_id text default null,
  p_detalle jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.auditoria (actor_id, actor_rol, accion, recurso_tipo, recurso_id, detalle)
  values (auth.uid(), privado.rol_actual(), p_accion, p_recurso_tipo, p_recurso_id, coalesce(p_detalle, '{}'::jsonb));
$$;

revoke all on function privado.registrar_auditoria(text, text, text, jsonb) from public;
-- Solo el servidor (y otras funciones security definer) escriben en la bitácora.
grant execute on function privado.registrar_auditoria(text, text, text, jsonb) to service_role;

---------------------------------------------------------------------------------------------------
-- config: ajustes que cambia un administrador sin programar (RF-55). Cada cambio va a la bitácora.
---------------------------------------------------------------------------------------------------
create table public.config (
  clave text primary key check (clave ~ '^[a-z][a-z0-9_.]{1,79}$'),
  valor jsonb not null,
  descripcion text check (char_length(descripcion) <= 300),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references auth.users (id) on delete set null
);

comment on table public.config is 'Parte C. Configuración editable por administradores.';

create trigger config_actualizado_en
before update on public.config
for each row execute function privado.tocar_actualizado_en();

alter table public.config enable row level security;

revoke all on public.config from anon, authenticated;
grant select, insert, update, delete on public.config to authenticated;

create policy "config: admin lee"
on public.config for select to authenticated
using ((select privado.es_admin()));

create policy "config: admin crea"
on public.config for insert to authenticated
with check ((select privado.es_admin()));

create policy "config: admin edita"
on public.config for update to authenticated
using ((select privado.es_admin()))
with check ((select privado.es_admin()));

create policy "config: admin borra"
on public.config for delete to authenticated
using ((select privado.es_admin()));

create function privado.auditar_config()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform privado.registrar_auditoria('config.borrar', 'config', old.clave);
    return old;
  end if;
  new.actualizado_por := auth.uid();
  perform privado.registrar_auditoria(
    case tg_op when 'INSERT' then 'config.crear' else 'config.editar' end,
    'config',
    new.clave
  );
  return new;
end;
$$;

revoke all on function privado.auditar_config() from public;

create trigger config_auditada
before insert or update or delete on public.config
for each row execute function privado.auditar_config();

---------------------------------------------------------------------------------------------------
-- Cierre: ninguna función de privado se ejecuta sin permiso explícito. Se reabren solo las que
-- usan las políticas (authenticated) o el servidor (service_role).
---------------------------------------------------------------------------------------------------
revoke all on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.rol_actual(), privado.es_admin() to authenticated, service_role;
