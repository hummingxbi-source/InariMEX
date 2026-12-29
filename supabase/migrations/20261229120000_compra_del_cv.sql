-- Parte A · comprar y descargar el CV en PDF (RF-13, RN-02, D-185).
--
-- Se compra una versión: el contenido y el diseño de ese momento, con su foto. Editar el CV no la
-- cambia, y la versión nueva se paga aparte. El cobro (`pagos`, `eventos_pago`, la pasarela y sus
-- avisos) es de C y todavía no existe: aquí solo queda qué se compró y si ya está pagado.
--
-- Un pago solo cuenta cuando lo dice la pasarela: nadie con sesión puede cambiar el estado de una
-- compra. Lo hace `confirmar_compra_cv`, que solo ejecuta el servidor de C.
--
-- Se cambian en `config`, sin programar:
--   cv.precio_centavos (4900)       precio con IVA incluido (RN-02)
--   cv.dias_de_descarga (30)        cuánto tiempo se puede descargar lo pagado (RN-02)
--   cv.gratis_al_contratado (0)     1 regala una descarga por cada contratación. Apagado: lo decide Luis

create table public.cv_versiones (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  -- SHA-256 del diseño, el contenido y la foto: dice si el CV de hoy es el que ya se pagó.
  huella text not null check (huella ~ '^[a-f0-9]{64}$'),
  diseno text not null check (diseno in ('clasico', 'moderno', 'compacto')),
  -- Lo que dibuja la plantilla (DatosPlantilla, de packages/cv-plantillas), sin la foto.
  contenido jsonb not null check (jsonb_typeof(contenido) = 'object' and octet_length(contenido::text) <= 100000),
  -- La foto de ese día, como data URI: la del almacén se reemplaza al subir otra. Hasta 2 MB (RF-11).
  foto text check (foto ~ '^data:image/(webp|jpeg);base64,' and char_length(foto) <= 2900000),
  creado_en timestamptz not null default now(),
  unique (candidato_id, huella)
);
comment on table public.cv_versiones is
  'Parte A. Copia del CV que se compró para descargar en PDF (RN-02). No cambia después de crearse.';

create table public.cv_compras (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null references public.candidatos (perfil_id) on delete cascade,
  version_id uuid not null references public.cv_versiones (id) on delete cascade,
  origen text not null default 'pago' check (origen in ('pago', 'contratado')),
  monto_centavos integer not null check (monto_centavos >= 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'pagada', 'rechazada')),
  -- El renglón de `pagos` (C). Pasa a llave foránea cuando exista esa tabla.
  pago_id uuid unique,
  pagada_en timestamptz,
  vigente_hasta timestamptz,
  creado_en timestamptz not null default now(),
  constraint cv_compras_pagada_con_fechas
    check ((estado = 'pagada') = (pagada_en is not null and vigente_hasta is not null))
);
comment on table public.cv_compras is
  'Parte A. Compras del CV en PDF. El estado lo cambia la pasarela, por confirmar_compra_cv (C).';
create index cv_compras_candidato on public.cv_compras (candidato_id, creado_en desc);
create index cv_compras_version on public.cv_compras (version_id);
-- Tocar "Pagar" dos veces no abre dos cobros de lo mismo.
create unique index cv_compras_una_pendiente on public.cv_compras (version_id) where estado = 'pendiente';

alter table public.cv_versiones enable row level security;
alter table public.cv_compras enable row level security;
revoke all on public.cv_versiones, public.cv_compras from public, anon, authenticated, service_role;
grant select on public.cv_versiones, public.cv_compras to authenticated;

create policy "cv_versiones: el dueño lee las suyas" on public.cv_versiones for select to authenticated
  using ((select privado.es_candidato_dueno(candidato_id)));
create policy "cv_versiones: admin lee todas" on public.cv_versiones for select to authenticated
  using ((select privado.es_admin()));
create policy "cv_compras: el dueño lee las suyas" on public.cv_compras for select to authenticated
  using ((select privado.es_candidato_dueno(candidato_id)));
create policy "cv_compras: admin lee todas" on public.cv_compras for select to authenticated
  using ((select privado.es_admin()));

-- Una descarga por cada contratación, si la opción está prendida.
create function privado.cv_gratis_para(p_candidato_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.ajuste_numero('cv.gratis_al_contratado', 0) > 0
     and (select count(*) from public.postulaciones p
           where p.candidato_id = p_candidato_id and p.estado = 'contratado')
       > (select count(*) from public.cv_compras c
           where c.candidato_id = p_candidato_id and c.origen = 'contratado')
$$;

-- Lo que le cuesta hoy a quien tiene la sesión. Vacío si no es candidato.
create function public.precio_del_cv()
returns table (centavos integer, dias integer)
language sql
stable
security definer
set search_path = ''
as $$
  select case when privado.cv_gratis_para(auth.uid()) then 0
              else privado.ajuste_numero('cv.precio_centavos', 4900)::integer end,
         privado.ajuste_numero('cv.dias_de_descarga', 30)::integer
   where auth.uid() is not null and privado.rol_actual() = 'candidato'
$$;

-- Guarda la versión y abre su compra; devuelve su id. Si esa versión ya está pagada y vigente, o tiene
-- un pago en proceso, devuelve esa misma: no se cobra dos veces.
-- Errores (código / pista):
--   42501 / sin_permiso     no es candidato
--   23514 / precio_cambio   el precio ya no es el que vio en pantalla
--   23514 / demasiadas      más de 20 compras abiertas en un día
create function public.comprar_cv(
  p_diseno text, p_contenido jsonb, p_foto text, p_huella text, p_centavos integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  precio integer;
  dias integer;
  gratis boolean;
  version uuid;
  compra uuid;
begin
  if yo is null or privado.rol_actual() is distinct from 'candidato' then
    raise exception 'Solo un candidato compra su CV' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  -- Dos toques a la vez se forman aquí.
  perform 1 from public.candidatos where perfil_id = yo for update;
  if not found then
    raise exception 'Todavía no tiene CV' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  select c.id into compra
    from public.cv_compras c join public.cv_versiones v on v.id = c.version_id
   where v.candidato_id = yo and v.huella = p_huella
     and ((c.estado = 'pagada' and c.vigente_hasta > now()) or c.estado = 'pendiente')
   order by c.estado = 'pagada' desc, c.vigente_hasta desc nulls last
   limit 1;
  if compra is not null then return compra; end if;

  select p.centavos, p.dias into precio, dias from public.precio_del_cv() p;
  if precio is distinct from p_centavos then
    raise exception 'El precio cambió' using errcode = 'check_violation', hint = 'precio_cambio';
  end if;
  if (select count(*) from public.cv_compras c
       where c.candidato_id = yo and c.creado_en > now() - interval '1 day') >= 20 then
    raise exception 'Demasiadas compras en un día' using errcode = 'check_violation', hint = 'demasiadas';
  end if;

  insert into public.cv_versiones (candidato_id, huella, diseno, contenido, foto)
  values (yo, p_huella, p_diseno, p_contenido, p_foto)
  on conflict (candidato_id, huella) do nothing;
  select v.id into version from public.cv_versiones v where v.candidato_id = yo and v.huella = p_huella;

  gratis := privado.cv_gratis_para(yo);
  insert into public.cv_compras (candidato_id, version_id, origen, monto_centavos, estado, pagada_en, vigente_hasta)
  values (yo, version, case when gratis then 'contratado' else 'pago' end, precio,
          case when gratis then 'pagada' else 'pendiente' end,
          case when gratis then now() end,
          case when gratis then now() + dias * interval '1 day' end)
  returning id into compra;
  return compra;
end;
$$;

-- Para el servicio de pagos de C, después de verificar la firma y consultar el pago a la pasarela
-- (ARQUITECTURA 7 y 9.5). Contesta 'hecho', 'repetida' (ya se sabía: no cambia nada) o 'no_existe'.
-- Una rechazada puede pasar a pagada: la persona reintentó con otra tarjeta en el mismo cobro. Una
-- pagada ya no cambia; los reembolsos esperan a Luis (P-15).
create function public.confirmar_compra_cv(
  p_compra_id uuid, p_resultado text, p_monto_centavos integer default null, p_pago_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  compra public.cv_compras%rowtype;
begin
  if p_resultado is null or p_resultado not in ('pagada', 'rechazada') then
    raise exception 'Resultado no válido' using errcode = 'check_violation', hint = 'resultado_invalido';
  end if;
  select * into compra from public.cv_compras where id = p_compra_id for update;
  if not found then return 'no_existe'; end if;
  if compra.estado = 'pagada' or compra.estado = p_resultado then return 'repetida'; end if;

  if p_resultado = 'pagada' then
    if p_monto_centavos is distinct from compra.monto_centavos then
      raise exception 'El monto cobrado no es el de la compra' using errcode = 'check_violation', hint = 'monto_distinto';
    end if;
    update public.cv_compras
       set estado = 'pagada', pagada_en = now(), pago_id = coalesce(p_pago_id, pago_id),
           vigente_hasta = now() + privado.ajuste_numero('cv.dias_de_descarga', 30) * interval '1 day'
     where id = compra.id;
  else
    update public.cv_compras set estado = 'rechazada', pago_id = coalesce(p_pago_id, pago_id) where id = compra.id;
  end if;
  return 'hecho';
end;
$$;

revoke all on function privado.cv_gratis_para(uuid), public.precio_del_cv(),
  public.comprar_cv(text, jsonb, text, text, integer),
  public.confirmar_compra_cv(uuid, text, integer, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.precio_del_cv(), public.comprar_cv(text, jsonb, text, text, integer) to authenticated;
grant execute on function public.confirmar_compra_cv(uuid, text, integer, uuid) to service_role;
