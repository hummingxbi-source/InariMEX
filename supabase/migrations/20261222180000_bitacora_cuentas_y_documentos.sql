-- Parte C: la bitácora deja borrar cuentas y anota quién abre documentos personales (RF-83, D-080).

---------------------------------------------------------------------------------------------------
-- Borrar una cuenta ponía `actor_id` en nulo, y la bitácora no acepta cambios: el borrado fallaba.
-- Al historial de postulaciones le pasaba igual. Sin la llave foránea el renglón no se toca. Queda el
-- identificador, que sin la cuenta ya no lleva a ningún nombre ni correo.
---------------------------------------------------------------------------------------------------
alter table public.auditoria drop constraint auditoria_actor_id_fkey;
comment on column public.auditoria.actor_id is
  'Quién lo hizo. Sin llave foránea a propósito: se conserva aunque la cuenta se borre.';

alter table public.postulacion_eventos drop constraint postulacion_eventos_actor_id_fkey;
comment on column public.postulacion_eventos.actor_id is
  'Quién lo movió. Sin llave foránea a propósito: se conserva aunque la cuenta se borre.';

---------------------------------------------------------------------------------------------------
-- documento_abierto: el panel la llama antes de mostrar una INE o una constancia. Si falla, no la
-- muestra.
---------------------------------------------------------------------------------------------------
create function public.documento_abierto(p_organizacion_id uuid, p_documento text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if p_documento is null or p_documento not in ('frente', 'reverso', 'constancia')
     or not exists (select 1 from public.organizaciones o where o.id = p_organizacion_id) then
    raise exception 'No reconocemos ese documento' using errcode = 'check_violation';
  end if;
  perform privado.registrar_auditoria(
    'documento.abrir', 'organizacion', p_organizacion_id::text,
    jsonb_build_object('documento', p_documento)
  );
end;
$$;

---------------------------------------------------------------------------------------------------
-- identificacion_borrada: el panel la llama después de borrar la INE con la API de Storage. Solo lo
-- anota si de verdad ya no está.
---------------------------------------------------------------------------------------------------
create function public.identificacion_borrada(p_organizacion_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if not exists (
    select 1 from public.organizaciones o
     where o.id = p_organizacion_id and o.estado_verificacion in ('verificada', 'rechazada')
  ) or exists (
    select 1 from storage.objects o
     where o.bucket_id = 'identificaciones'
       and o.name in (p_organizacion_id::text || '/frente', p_organizacion_id::text || '/reverso')
  ) then
    raise exception 'La identificación no se ha borrado'
      using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  perform privado.registrar_auditoria(
    'identificacion.borrar', 'organizacion', p_organizacion_id::text
  );
end;
$$;

revoke all on function public.documento_abierto(uuid, text), public.identificacion_borrada(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.documento_abierto(uuid, text), public.identificacion_borrada(uuid)
  to authenticated;
