-- Parte B · Fase 4: la factura del lado de la empresa (EMPRESA-CIERRE 5.3). La solicitud se crea
-- sola cuando la empresa paga (la inserta C con los datos ya verificados) y Luis sube el PDF y el
-- XML desde su panel (C). Aquí va lo que ve y hace la empresa: elegir el uso de CFDI una vez, ver
-- sus facturas en "Pagos" y descargarlas cuando estén listas.
--
-- REVISIÓN DE C: este archivo crea el bucket `facturas` y sus políticas de Storage (RLS de
-- storage.objects). Según CONTRIBUTING 4, lo revisan los otros dos. El dueño solo lee lo de su
-- organización; quien sube (Luis) es el administrador. Ver D (nueva) y PEDIDOS-DE-B-PARA-A-Y-C.

---------------------------------------------------------------------------------------------------
-- Uso de CFDI: se elige una vez y se guarda en el RFC verificado (EMPRESA-CIERRE 5.3). Catálogo
-- corto del SAT; si Luis necesita otro, se agrega aquí (todavía no hay catálogo RF-55 para esto).
---------------------------------------------------------------------------------------------------
alter table public.organizacion_rfc
  add column uso_cfdi text check (uso_cfdi is null or uso_cfdi in ('G01', 'G03', 'P01', 'S01'));

comment on column public.organizacion_rfc.uso_cfdi is
  'Uso de CFDI elegido una vez por la empresa (EMPRESA-CIERRE 5.3). Lo usa C al crear la factura.';

-- La empresa elige (o cambia) su uso de CFDI. Solo el dueño, y solo sobre un RFC verificado suyo.
create function public.fijar_uso_cfdi(p_rfc_id uuid, p_uso text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select privado.mi_rol_en_organizacion()) is distinct from 'dueno' then
    raise exception 'Solo el dueño elige el uso de CFDI'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if p_uso not in ('G01', 'G03', 'P01', 'S01') then
    raise exception 'Uso de CFDI no válido' using errcode = 'check_violation', hint = 'uso_invalido';
  end if;
  update public.organizacion_rfc
     set uso_cfdi = p_uso, actualizado_en = now()
   where id = p_rfc_id
     and organizacion_id = (select privado.mi_organizacion())
     and estado = 'verificado';
  if not found then
    raise exception 'No encontramos ese RFC verificado' using errcode = 'no_data_found', hint = 'sin_rfc';
  end if;
end;
$$;

comment on function public.fijar_uso_cfdi(uuid, text) is
  'Parte B. La empresa elige su uso de CFDI (EMPRESA-CIERRE 5.3). Solo el dueño, sobre su RFC verificado.';

-- Los datos fiscales para la pantalla de Pagos: el RFC verificado y el uso elegido. Solo el dueño.
create function public.datos_de_factura()
returns table (rfc_id uuid, rfc text, razon_social text, uso_cfdi text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rfc, r.razon_social, r.uso_cfdi
    from public.organizacion_rfc r
   where r.organizacion_id = (select privado.mi_organizacion())
     and r.estado = 'verificado'
     and (select privado.mi_rol_en_organizacion()) = 'dueno'
   order by r.creado_en
   limit 1
$$;

comment on function public.datos_de_factura() is
  'Parte B. RFC verificado y uso de CFDI para la pantalla de Pagos (EMPRESA-CIERRE 5.3). Solo el dueño.';

---------------------------------------------------------------------------------------------------
-- Bucket privado de facturas (REVISIÓN DE C). El Worker las sirve; el navegador nunca las pide a
-- Supabase. Rutas: <organizacion_id>/<id de la solicitud>.pdf y .xml.
---------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('facturas', 'facturas', false, 5242880, array['application/pdf', 'application/xml', 'text/xml'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- El dueño lee solo las facturas de su organización (la carpeta lleva su id).
create policy "facturas: el dueño lee las de su organización"
on storage.objects for select to authenticated
using (
  bucket_id = 'facturas'
  and (storage.foldername(name))[1] = (select privado.mi_organizacion())::text
  and (select privado.mi_rol_en_organizacion()) = 'dueno'
);

-- Las sube el administrador (Luis, desde su panel). La empresa nunca sube una factura.
create policy "facturas: el administrador las sube"
on storage.objects for insert to authenticated
with check (bucket_id = 'facturas' and (select privado.es_admin()));

create policy "facturas: el administrador las reemplaza"
on storage.objects for update to authenticated
using (bucket_id = 'facturas' and (select privado.es_admin()))
with check (bucket_id = 'facturas' and (select privado.es_admin()));

create policy "facturas: el administrador las lee"
on storage.objects for select to authenticated
using (bucket_id = 'facturas' and (select privado.es_admin()));

revoke all on function
  public.fijar_uso_cfdi(uuid, text), public.datos_de_factura()
  from public, anon, authenticated, service_role;
grant execute on function
  public.fijar_uso_cfdi(uuid, text), public.datos_de_factura()
  to authenticated;
