-- Parte C: dejar de escribirle a una dirección que rebota o que marcó un correo como no deseado
-- (RF-60, ARQUITECTURA 7). Ver D-122. Resend lo avisa a /api/correos. Insistir baja la reputación del
-- dominio y hace que los demás correos caigan en no deseados.

-- Sin la dirección: solo su huella, porque también puede ser de alguien sin cuenta (una invitación).
create table public.correos_bloqueados (
  huella text primary key check (huella ~ '^[0-9a-f]{64}$'),
  motivo text not null check (motivo in ('rebote', 'queja')),
  creado_en timestamptz not null default now()
);
comment on table public.correos_bloqueados is
  'Parte C. Direcciones a las que ya no se les escribe. Se olvidan al año, o antes si la persona pide volver a intentar.';
alter table public.correos_bloqueados enable row level security;
revoke all on public.correos_bloqueados from public, anon, authenticated, service_role;
create index correo_outbox_proveedor on public.correo_outbox (proveedor_id) where proveedor_id is not null;

create function privado.huella_de_correo(p_correo text)
returns text
language sql
immutable
set search_path = ''
as $$ select encode(sha256(convert_to(lower(trim(p_correo)), 'UTF8')), 'hex') $$;

-- Lo llama el Worker con la llave de servicio, después de comprobar la firma de Resend. Si el mismo
-- aviso llega dos veces, la segunda no hace nada.
create function public.correo_rebotado(p_proveedor_id text, p_correo text, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil uuid;
begin
  update public.correo_outbox set estado = 'fallido', ultimo_error = p_motivo
   where proveedor_id = p_proveedor_id and estado = 'enviado';

  insert into public.correos_bloqueados (huella, motivo)
  values (privado.huella_de_correo(p_correo), p_motivo)
  on conflict (huella) do nothing;
  if not found then return; end if;

  select p.id into v_perfil
    from auth.users u join public.perfiles p on p.id = u.id
   where u.email = lower(trim(p_correo));
  if v_perfil is not null then
    perform privado.registrar_auditoria('cuenta.correo_no_llega', 'perfil', v_perfil::text,
                                        jsonb_build_object('motivo', p_motivo));
    -- Solo en la app: por correo no le llegaría.
    perform privado.avisar_en_app(v_perfil, 'correo_no_llega', jsonb_build_object('motivo', p_motivo));
  end if;
end;
$$;

-- La persona ve por qué no le llegan y puede pedir que se vuelva a intentar.
create function public.mi_correo_no_llega()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select b.motivo from auth.users u
    join public.correos_bloqueados b on b.huella = privado.huella_de_correo(u.email)
   where u.id = auth.uid()
$$;

create function public.volver_a_escribirme()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.correos_bloqueados b using auth.users u
   where u.id = auth.uid() and b.huella = privado.huella_de_correo(u.email)
$$;

-- Con la cuenta se va también su huella.
create function privado.olvidar_correo_bloqueado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.correos_bloqueados where huella = privado.huella_de_correo(old.email);
  return null;
end;
$$;
create trigger olvidar_correo_bloqueado
  after delete on auth.users
  for each row when (old.email is not null)
  execute function privado.olvidar_correo_bloqueado();

-- Igual que en 20261223070000, más el paso que aparta las direcciones bloqueadas.
create or replace function public.tomar_correos(p_limite integer default 20)
returns table (id uuid, tipo text, correo text, datos jsonb, baja uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.correo_outbox c where c.terminado_en < now() - interval '30 days';
  delete from public.correos_bloqueados b where b.creado_en < now() - interval '1 year';
  -- Un aviso de hace días confunde más de lo que ayuda (por ejemplo, si el envío estuvo apagado).
  update public.correo_outbox c
     set estado = 'fallido', terminado_en = now(),
         ultimo_error = case when c.intentos >= 6 then coalesce(c.ultimo_error, 'sin_respuesta') else 'caducado' end
   where c.estado in ('pendiente', 'enviando') and c.enviar_desde <= now()
     and (c.intentos >= 6 or c.enviar_desde < now() - interval '3 days');
  update public.correo_outbox c
     set estado = 'cancelado', terminado_en = now()
    from public.perfiles p
   where p.id = c.perfil_id and p.estado = 'suspendido'
     and c.estado = 'pendiente' and c.enviar_desde <= now() and c.tipo <> 'cuenta_cambiada';
  update public.correo_outbox c
     set estado = 'fallido', terminado_en = now(), ultimo_error = 'direccion_bloqueada'
   where c.estado = 'pendiente' and c.enviar_desde <= now()
     and exists (
       select 1 from public.correos_bloqueados b
        where b.huella = privado.huella_de_correo(
          coalesce(c.correo, (select u.email from auth.users u where u.id = c.perfil_id))));

  return query
  with lote as (
    select c.id from public.correo_outbox c
     where c.estado in ('pendiente', 'enviando') and c.enviar_desde <= now()
     order by c.enviar_desde
     limit least(greatest(p_limite, 1), 50)
     for update skip locked
  ), tomados as (
    update public.correo_outbox c
       set estado = 'enviando', intentos = c.intentos + 1, enviar_desde = now() + interval '10 minutes'
      from lote where c.id = lote.id
    returning c.id, c.tipo, c.perfil_id, c.correo, c.datos
  )
  select t.id, t.tipo, coalesce(t.correo, u.email::text), t.datos, p.baja
    from tomados t
    left join auth.users u on u.id = t.perfil_id
    left join public.preferencias_aviso p
      on p.perfil_id = t.perfil_id and p.categoria = privado.categoria_de_correo(t.tipo);
end;
$$;

revoke all on function
  privado.huella_de_correo(text), privado.olvidar_correo_bloqueado(),
  public.correo_rebotado(text, text, text), public.mi_correo_no_llega(), public.volver_a_escribirme()
  from public, anon, authenticated, service_role;
grant execute on function public.correo_rebotado(text, text, text) to service_role;
grant execute on function public.mi_correo_no_llega(), public.volver_a_escribirme() to authenticated;
