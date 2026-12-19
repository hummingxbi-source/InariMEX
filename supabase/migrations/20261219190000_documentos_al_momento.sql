-- Parte B · Fase 1, ajustes después de probarla (D-069).
--   * "Tipo de empresa" ya no se pide: lo decía dos veces junto con el sector. La columna se queda
--     vacía y se borra en otro PR (CONTRIBUTING 8, dos pasos).
--   * Los documentos se suben en cuanto se eligen, antes de guardar el RFC, y se pueden quitar.

alter table public.organizaciones alter column tipo drop not null;
comment on column public.organizaciones.tipo is 'En desuso desde D-069. No leer ni escribir.';

-- El dueño ve su carpeta completa: también la constancia que subió y todavía no tiene RFC.
create or replace function privado.constancia_propia(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    privado.mi_rol_en_organizacion() = 'dueno'
    and split_part(p_ruta, '/', 1) = privado.mi_organizacion()::text,
    false
  )
$$;

-- Ruta: `<su organización>/<uuid>`. Ese uuid será el id del RFC. Si ya hay un RFC con ese id, tiene
-- que ser suyo y seguir pendiente.
create or replace function privado.constancia_editable(p_ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.constancia_propia(p_ruta)
    and p_ruta ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1 from public.organizaciones o
       where o.id = privado.mi_organizacion()
         and o.estado_verificacion <> 'en_revision'
         and o.estado_seguridad = 'normal'
    )
    and not exists (
      select 1 from public.organizacion_rfc r
       where r.id::text = split_part(p_ruta, '/', 2)
         and (r.organizacion_id <> privado.mi_organizacion() or r.estado <> 'pendiente')
    )
$$;

create policy "constancias-fiscales: el dueño quita la suya"
on storage.objects for delete to authenticated
using (bucket_id = 'constancias-fiscales' and privado.constancia_editable(name));
create policy "identificaciones: el dueño quita la suya"
on storage.objects for delete to authenticated
using (bucket_id = 'identificaciones' and privado.identificacion_editable(name));

-- Primero confirma que la empresa existe. Así, la pista `registro_en_uso` por documentos solo sale
-- cuando el RFC es correcto, y la app puede quitarlos y reintentar sin que nadie pierda nada antes.
create or replace function public.descartar_y_pedir_acceso(p_rfc text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.organizacion_rfc r where r.rfc = upper(btrim(p_rfc)) and r.estado = 'verificado'
  ) then
    raise exception 'No encontramos una empresa con ese RFC'
      using errcode = 'check_violation', hint = 'empresa_no_encontrada';
  end if;
  perform public.descartar_registro();
  return public.pedir_acceso(p_rfc);
end;
$$;
