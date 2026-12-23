-- Parte C · segundo factor de los administradores (RF-05, ARQUITECTURA 9.1).
-- El código lo revisa Supabase Auth. Aquí van el límite de intentos y la bitácora (RF-83).

-- Aparta un intento antes de revisar el código. Devuelve false si ya hubo 5 en 15 minutos desde la
-- última vez que entró. Se cuenta antes, y con candado, para que varias peticiones a la vez no
-- pasen del límite.
create function public.apartar_intento_segundo_factor()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  ultimo_exito bigint;
  intentos integer;
begin
  -- Sin exigir aal2: quien llama apenas lo está consiguiendo.
  if yo is null or privado.rol_actual() is distinct from 'admin' then
    raise exception 'Solo para administradores'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('segundo_factor:' || yo::text, 0));

  select max(a.id) into ultimo_exito
    from public.auditoria a
   where a.actor_id = yo and a.accion in ('segundo_factor.activar', 'segundo_factor.entrar');
  select count(*) into intentos
    from public.auditoria a
   where a.actor_id = yo and a.accion = 'segundo_factor.intento'
     and a.ocurrio_en > now() - interval '15 minutes'
     and a.id > coalesce(ultimo_exito, 0);
  if intentos >= 5 then
    return false;
  end if;

  perform privado.registrar_auditoria('segundo_factor.intento', 'perfil', yo::text);
  return true;
end;
$$;

-- Deja en la bitácora que el administrador activó su segundo factor o entró con él.
create function public.anotar_segundo_factor(p_activado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  perform privado.registrar_auditoria(
    case when p_activado then 'segundo_factor.activar' else 'segundo_factor.entrar' end,
    'perfil', auth.uid()::text
  );
end;
$$;

revoke all on function public.apartar_intento_segundo_factor(), public.anotar_segundo_factor(boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.apartar_intento_segundo_factor(), public.anotar_segundo_factor(boolean)
  to authenticated;
