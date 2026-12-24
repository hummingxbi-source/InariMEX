-- Parte C: ver y cerrar los dispositivos que tienen mi cuenta abierta (RF-06). Ver D-124.

-- Lo que está abierto lo sabe Supabase Auth; el nombre sale de `dispositivos`. Lo que Auth guarda como
-- navegador y conexión no sirve: es el Worker, no la persona.
create function public.mis_sesiones()
returns table (id uuid, nombre text, visto_en timestamptz, actual boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, d.nombre,
         greatest(s.created_at, s.refreshed_at at time zone 'UTC', d.visto_en),
         s.id is not distinct from (auth.jwt() ->> 'session_id')::uuid
    from auth.sessions s
    left join public.dispositivos d on d.sesion_id = s.id and d.perfil_id = s.user_id
   where s.user_id = auth.uid()
     -- La cookie de la app no dura más de 30 días: una sesión más vieja ya no abre nada.
     and s.created_at > now() - interval '30 days'
   order by 4 desc, 3 desc, 1
$$;

-- Con `p_id` cierra esa; sin él, todas menos la que se está usando. Esa se cierra con "Salir".
create function public.cerrar_mis_sesiones(p_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo constant uuid := auth.uid();
  v_actual constant uuid := (auth.jwt() ->> 'session_id')::uuid;
  v_cuantas integer;
begin
  -- Sin saber cuál es la actual, "todas las demás" las cerraría todas.
  if yo is null or v_actual is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  delete from auth.sessions s
   where s.user_id = yo and s.id <> v_actual and (p_id is null or s.id = p_id);
  get diagnostics v_cuantas = row_count;
  if v_cuantas > 0 then
    perform privado.registrar_auditoria('cuenta.sesiones_cerradas', 'perfil', yo::text,
                                        jsonb_build_object('cuantas', v_cuantas));
  end if;
  return v_cuantas;
end;
$$;

revoke all on function public.mis_sesiones(), public.cerrar_mis_sesiones(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.mis_sesiones(), public.cerrar_mis_sesiones(uuid) to authenticated;

-- Igual que en 20261224010000, más el paso que cierra la sesión anterior del mismo navegador.
create or replace function public.registrar_dispositivo(p_huella text, p_nombre text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo constant uuid := auth.uid();
  v_nuevo boolean;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  delete from public.dispositivos where perfil_id = yo and visto_en < now() - interval '1 year';

  -- Volvió a entrar desde el mismo navegador: su sesión de antes ya no la usa nadie.
  delete from auth.sessions s using public.dispositivos d
   where d.perfil_id = yo and d.huella = p_huella and s.id = d.sesion_id and s.user_id = yo
     and s.id is distinct from (auth.jwt() ->> 'session_id')::uuid;

  insert into public.dispositivos as d (perfil_id, huella, nombre, sesion_id)
  values (yo, p_huella, p_nombre, (auth.jwt() ->> 'session_id')::uuid)
  on conflict (perfil_id, huella) do update
    set nombre = excluded.nombre, sesion_id = excluded.sesion_id, visto_en = now()
  returning d.xmax = 0 into v_nuevo;

  if not v_nuevo or not exists (
    select 1 from public.dispositivos where perfil_id = yo and huella <> p_huella
  ) then
    return;
  end if;
  perform privado.registrar_auditoria('cuenta.dispositivo_nuevo', 'perfil', yo::text);
  if (select count(*) from public.correo_outbox
       where perfil_id = yo and tipo = 'acceso_nuevo' and creado_en > now() - interval '1 day') < 5 then
    perform privado.encolar_correo('acceso_nuevo', yo, null,
      jsonb_build_object('dispositivo', p_nombre, 'cuando', now()));
  end if;
end;
$$;
