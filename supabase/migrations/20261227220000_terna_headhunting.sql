-- Parte C: el administrador arma la terna desde el panel (RF-72). Ver D-155.
-- `headhunting_ternas` es de B (D-063) y no cambia.

-- Agrega a una persona en el primer lugar libre. `p_correo`: si tiene cuenta, para que al borrarla
-- también salga de la terna. `p_de_acuerdo`: el administrador confirma que esa persona aceptó.
create function public.poner_en_terna(
  p_id uuid, p_nombre text, p_resumen text, p_correo text default null, p_de_acuerdo boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  en text;
  quien uuid;
  lugar smallint;
begin
  perform privado.exigir_admin();
  if p_de_acuerdo is not true then
    raise exception 'Falta su acuerdo' using errcode = 'check_violation', hint = 'falta_acuerdo';
  end if;
  -- El candado evita que dos administradores tomen el mismo lugar.
  select h.estado into en from public.headhunting_solicitudes h where h.id = p_id for update;
  if en is distinct from 'en_busqueda' then
    raise exception 'La terna ya no se puede cambiar' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;

  if nullif(btrim(p_correo), '') is not null then
    select c.perfil_id into quien
      from public.candidatos c join auth.users u on u.id = c.perfil_id
     where lower(u.email) = lower(btrim(p_correo));
    if quien is null then
      raise exception 'No hay un candidato con ese correo' using errcode = 'check_violation', hint = 'sin_cuenta';
    end if;
    if exists (select 1 from public.headhunting_ternas t where t.solicitud_id = p_id and t.candidato_id = quien) then
      raise exception 'Ya está en la terna' using errcode = 'check_violation', hint = 'ya_en_terna';
    end if;
  end if;

  select n into lugar from generate_series(1, 3) n
   where not exists (select 1 from public.headhunting_ternas t where t.solicitud_id = p_id and t.posicion = n)
   order by n limit 1;
  if lugar is null then
    raise exception 'La terna está llena' using errcode = 'check_violation', hint = 'terna_llena';
  end if;

  insert into public.headhunting_ternas (solicitud_id, posicion, candidato_id, nombre, resumen)
  values (p_id, lugar, quien, btrim(p_nombre), btrim(p_resumen));
  perform privado.registrar_auditoria('headhunting.poner_en_terna', 'headhunting', p_id::text, jsonb_build_object('lugar', lugar));
end;
$$;

create function public.quitar_de_terna(p_id uuid, p_posicion smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  en text;
begin
  perform privado.exigir_admin();
  select h.estado into en from public.headhunting_solicitudes h where h.id = p_id for update;
  if en is distinct from 'en_busqueda' then
    raise exception 'La terna ya no se puede cambiar' using errcode = 'check_violation', hint = 'transicion_invalida';
  end if;
  delete from public.headhunting_ternas t where t.solicitud_id = p_id and t.posicion = p_posicion;
  if found then
    perform privado.registrar_auditoria('headhunting.quitar_de_terna', 'headhunting', p_id::text, jsonb_build_object('lugar', p_posicion));
  end if;
end;
$$;

revoke all on function public.poner_en_terna(uuid, text, text, text, boolean), public.quitar_de_terna(uuid, smallint)
  from public, anon, authenticated, service_role;
grant execute on function public.poner_en_terna(uuid, text, text, text, boolean), public.quitar_de_terna(uuid, smallint)
  to authenticated;
