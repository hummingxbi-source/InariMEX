-- Parte B · Fase 3: catálogo de planes y prueba gratis (RF-50, RF-51). Las PANTALLAS y los LÍMITES
-- son de B; el SERVICIO de pagos (pasarela, cobro recurrente, webhooks) es de C (EMPRESA-CIERRE §5 y
-- §9). Por eso aquí no hay pasarela ni montos cobrados: solo el catálogo, el plan elegido y la prueba
-- de 14 días, que no necesita pasarela.
--
-- PENDIENTE P-08: los precios y límites definitivos los define Luis (RF-50). Los valores de abajo son
-- de EJEMPLO y se editan sin programar (RF-55). El estado del plan vive en `organizacion_plan` (ya
-- existe, Fase 0); aquí solo se agrega a qué plan del catálogo apunta.

---------------------------------------------------------------------------------------------------
-- planes: catálogo configurable. Null en un límite = ilimitado.
---------------------------------------------------------------------------------------------------
create table public.planes (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,30}$'),
  nombre text not null check (char_length(btrim(nombre)) between 2 and 40),
  orden smallint not null default 0,
  precio_centavos integer not null check (precio_centavos >= 0),
  -- Límites. Null = ilimitado.
  vacantes_max integer check (vacantes_max is null or vacantes_max >= 0),
  perfiles_mes integer check (perfiles_mes is null or perfiles_mes >= 0),
  usuarios_max integer check (usuarios_max is null or usuarios_max >= 1),
  destacadas smallint not null default 0,
  exploracion boolean not null default false,
  -- Este plan ofrece la prueba gratis de 14 días.
  incluye_prueba boolean not null default false,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now()
);

comment on table public.planes is
  'Parte B. Catálogo de planes (RF-50). Precios y límites de EJEMPLO hasta que Luis los defina (P-08).';
create index planes_activos on public.planes (orden) where activo;

create trigger planes_actualizado_en
before update on public.planes
for each row execute function privado.tocar_actualizado_en();

-- A qué plan apunta la organización. La prueba y el cobro recurrente mueven `organizacion_plan.estado`.
alter table public.organizacion_plan
  add column plan_id text references public.planes (id) on delete set null;
comment on column public.organizacion_plan.plan_id is
  'Plan elegido del catálogo. La prueba la fija B; el cobro recurrente lo confirma C (pasarela).';

---------------------------------------------------------------------------------------------------
-- Valores de EJEMPLO (P-08). Se cambian sin programar desde el panel de admin (RF-55).
---------------------------------------------------------------------------------------------------
insert into public.planes
  (id, nombre, orden, precio_centavos, vacantes_max, perfiles_mes, usuarios_max, destacadas, exploracion, incluye_prueba)
values
  ('basico', 'Básico', 1, 149900, 3,    30,   2,  0, false, true),
  ('pro',    'Pro',    2, 299900, 10,   150,  5,  2, false, true),
  ('plus',   'Plus',   3, 499900, null, null, 15, 5, true,  true);

---------------------------------------------------------------------------------------------------
-- activar_prueba_gratis: solo el dueño, una vez por organización, sobre una empresa verificada
-- (lo refuerza el disparador `estados_plan`). Deja el plan en `prueba` por 14 días (configurable).
-- Errores (código / pista):
--   42501 / sin_permiso            no es dueño de una empresa
--   23514 / plan_no_disponible     el plan no existe, está inactivo o no ofrece prueba
--   23514 / empresa_sin_verificar  todavía no está verificada (del disparador)
--   23514 / prueba_usada           ya se usó la prueba (del disparador)
--   23514 / transicion_invalida    ya tiene un plan en curso (del disparador)
---------------------------------------------------------------------------------------------------
create function public.activar_prueba_gratis(p_plan_id text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid := privado.mi_organizacion();
  dias numeric := privado.ajuste_numero('plan.dias_prueba', 14);
  vence timestamptz := now() + dias * interval '1 day';
  actual public.organizacion_plan%rowtype;
begin
  if org is null or privado.mi_rol_en_organizacion() <> 'dueno' then
    raise exception 'Solo el dueño activa la prueba'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if not exists (
    select 1 from public.planes where id = p_plan_id and activo and incluye_prueba
  ) then
    raise exception 'Ese plan no ofrece prueba gratis'
      using errcode = 'check_violation', hint = 'plan_no_disponible';
  end if;

  select * into actual from public.organizacion_plan where organizacion_id = org for update;
  -- La prueba es una sola por organización, y solo desde "sin plan" (el disparador vuelve a revisar
  -- la verificación y la transición).
  if actual.prueba_usada_en is not null then
    raise exception 'La prueba ya se usó'
      using errcode = 'check_violation', hint = 'prueba_usada';
  end if;
  if actual.estado <> 'sin_plan' then
    raise exception 'Ya tienes un plan en curso'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  update public.organizacion_plan
     set estado = 'prueba', plan_id = p_plan_id, vence_en = vence
   where organizacion_id = org;

  perform privado.registrar_auditoria('plan.prueba', 'organizacion', org::text,
    jsonb_build_object('plan', p_plan_id, 'vence_en', vence));
  return vence;
end;
$$;

comment on function public.activar_prueba_gratis(text) is
  'Parte B. Activa la prueba de 14 días (RF-51). Sin pasarela: el cobro recurrente es de C.';

---------------------------------------------------------------------------------------------------
-- mi_plan: lo que la pantalla de la empresa necesita mostrar. Estado real (una prueba vencida ya
-- cuenta como vencida), plan elegido, sus límites y el uso de hoy. Solo el dueño ve los límites y el
-- uso; el equipo ve el estado para saber si pueden trabajar.
---------------------------------------------------------------------------------------------------
create function public.mi_plan()
returns table (
  estado text, desde timestamptz, vence_en timestamptz, plan_id text, plan_nombre text,
  soy_dueno boolean, prueba_usada boolean,
  vacantes_max integer, perfiles_mes integer, usuarios_max integer, exploracion boolean,
  vacantes_activas integer, perfiles_mes_usados integer, usuarios integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with org as (select privado.mi_organizacion() as id),
  soy as (select privado.mi_rol_en_organizacion() = 'dueno' as dueno)
  select
    pl.estado,
    pl.desde,
    op.vence_en,
    op.plan_id,
    p.nombre,
    soy.dueno,
    op.prueba_usada_en is not null,
    p.vacantes_max,
    p.perfiles_mes,
    p.usuarios_max,
    coalesce(p.exploracion, false),
    (select count(*)::int from public.vacantes v
      where v.organizacion_id = org.id and v.estado in ('publicada', 'pausada', 'en_revision')),
    (select count(distinct vp.candidato_id)::int from public.vistas_perfil vp
      where vp.organizacion_id = org.id and vp.origen = 'base'
        and vp.creado_en >= date_trunc('month', now())),
    (select count(*)::int from public.miembros m where m.organizacion_id = org.id)
  from org
  cross join soy
  join public.organizacion_plan op on op.organizacion_id = org.id
  cross join lateral privado.plan_de(org.id) pl
  left join public.planes p on p.id = op.plan_id
$$;

comment on function public.mi_plan() is
  'Parte B. Estado del plan, sus límites y el uso del mes, para la pantalla de la empresa.';

---------------------------------------------------------------------------------------------------
-- RLS. El catálogo activo lo lee cualquiera con sesión; nadie lo escribe desde la app (RF-55 admin).
---------------------------------------------------------------------------------------------------
alter table public.planes enable row level security;
revoke all on public.planes from anon, authenticated, service_role;
grant select on public.planes to authenticated, service_role;

create policy "planes: el catálogo activo se lee con sesión"
on public.planes for select to authenticated
using (activo);

---------------------------------------------------------------------------------------------------
-- Cierre
---------------------------------------------------------------------------------------------------
revoke all on function
  public.activar_prueba_gratis(text), public.mi_plan()
  from public, anon, authenticated, service_role;
grant execute on function
  public.activar_prueba_gratis(text), public.mi_plan()
  to authenticated;
