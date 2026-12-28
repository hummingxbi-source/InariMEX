-- Parte C: una sesión cerrada deja de servir al momento (RF-06, D-165).
--
-- "Salir", cerrar un dispositivo o cambiar la contraseña borran la sesión en Supabase Auth, pero el
-- token que ya se había entregado seguía valiendo hasta una hora. PostgREST ya llama a
-- `revisar_cuenta_activa()` antes de cada petición (D-092): ahora también pregunta por la sesión.

-- Vive en privado y con los permisos de su dueño porque nadie más puede leer auth.sessions. Solo
-- contesta sobre la sesión de quien llama.
create function privado.sesion_abierta()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions s
     where s.id = (auth.jwt() ->> 'session_id')::uuid
       and s.user_id = auth.uid()
       and (s.not_after is null or s.not_after > now())
  )
$$;
revoke all on function privado.sesion_abierta() from public, anon, service_role;
grant execute on function privado.sesion_abierta() to authenticated;

create or replace function public.revisar_cuenta_activa()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  if exists (select 1 from public.perfiles p where p.id = auth.uid() and p.estado = 'suspendido') then
    raise exception 'Cuenta suspendida' using errcode = 'PT401', hint = 'cuenta_suspendida';
  end if;
  if not privado.sesion_abierta() then
    raise exception 'Sesión cerrada' using errcode = 'PT401', hint = 'sesion_cerrada';
  end if;
end;
$$;
