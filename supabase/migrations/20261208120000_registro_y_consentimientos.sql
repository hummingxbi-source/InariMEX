-- Parte C · registro de cuentas (RF-01, RF-02) y consentimientos (RNF-40).
--
-- El rol se fija en la base al crear la cuenta, en el mismo INSERT de Supabase Auth:
--   * El servidor manda el rol pedido en user_metadata.rol_solicitado al llamar a signUp.
--   * Este disparador lo copia a app_metadata.rol solo si es 'candidato' o 'empresa' y la cuenta
--     todavía no tiene rol. 'admin' nunca entra por aquí: lo asigna otro administrador (RF-05).
--   * Solo corre al crear la cuenta. Cambiar user_metadata después (el usuario puede) no toca el rol.
-- Así no hace falta la llave de servicio para registrar y no hay un momento con cuenta sin rol.

create function privado.rol_al_registrarse()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'rol', '') = ''
     and new.raw_user_meta_data ->> 'rol_solicitado' in ('candidato', 'empresa') then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('rol', new.raw_user_meta_data ->> 'rol_solicitado');
  end if;
  return new;
end;
$$;

create trigger rol_al_registrarse
before insert on auth.users
for each row execute function privado.rol_al_registrarse();

-- El perfil nace con el nombre que la persona escribió al registrarse (solo al crear la cuenta).
create or replace function privado.sincronizar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevo_rol public.rol_usuario;
  nombre_inicial text;
begin
  nuevo_rol := case new.raw_app_meta_data ->> 'rol'
    when 'candidato' then 'candidato'::public.rol_usuario
    when 'empresa' then 'empresa'::public.rol_usuario
    when 'admin' then 'admin'::public.rol_usuario
  end;

  if nuevo_rol is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    nombre_inicial := nullif(left(btrim(new.raw_user_meta_data ->> 'nombre'), 120), '');
  end if;

  insert into public.perfiles (id, rol, nombre)
  values (new.id, nuevo_rol, nombre_inicial)
  on conflict (id) do update set rol = excluded.rol
  where public.perfiles.rol is distinct from excluded.rol;

  return new;
end;
$$;

---------------------------------------------------------------------------------------------------
-- consentimientos: qué aceptó cada cuenta, qué versión y cuándo (RNF-40, LFPDPPP).
---------------------------------------------------------------------------------------------------
create table public.consentimientos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  documento text not null check (documento in ('aviso_privacidad', 'terminos', 'mayoria_de_edad')),
  version text not null check (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  aceptado_en timestamptz not null default now(),
  unique (usuario_id, documento, version)
);

comment on table public.consentimientos is
  'Parte C. Consentimientos con fecha y versión del documento. Solo se escriben desde la base.';

create index consentimientos_usuario on public.consentimientos (usuario_id);

alter table public.consentimientos enable row level security;

revoke all on public.consentimientos from anon, authenticated;
grant select on public.consentimientos to authenticated;

create policy "consentimientos: cada quien lee los suyos"
on public.consentimientos for select to authenticated
using (usuario_id = (select auth.uid()));

create policy "consentimientos: admin lee todos"
on public.consentimientos for select to authenticated
using ((select privado.es_admin()));

-- Al crear la cuenta se guardan los consentimientos que vienen en
-- user_metadata.consentimientos = { "aviso_privacidad": "AAAA-MM-DD", ... }.
-- Se ignora cualquier documento desconocido o versión mal formada.
create function privado.registrar_consentimientos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if jsonb_typeof(new.raw_user_meta_data -> 'consentimientos') = 'object' then
    insert into public.consentimientos (usuario_id, documento, version)
    select new.id, c.key, c.value
      from jsonb_each_text(new.raw_user_meta_data -> 'consentimientos') as c
     where c.key in ('aviso_privacidad', 'terminos', 'mayoria_de_edad')
       and c.value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger registrar_consentimientos
after insert on auth.users
for each row execute function privado.registrar_consentimientos();

-- Mismo cierre que la migración base: nada de privado se ejecuta sin permiso explícito.
revoke all on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.rol_actual(), privado.es_admin() to authenticated, service_role;
