-- Parte C: cada quien borra su cuenta y sus datos (RF-06, RN-26). Ver D-084.

-- 'si', o 'unico_dueno': la empresa se quedaría sin nadie que la administre (misma regla que
-- quitar_miembro), y sus datos se conservan 90 días al cerrarla (D-058).
create function public.puedo_borrar_mi_cuenta()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1 from public.miembros m
     where m.perfil_id = auth.uid() and m.rol = 'dueno' and not exists (
       select 1 from public.miembros otro
        where otro.organizacion_id = m.organizacion_id and otro.rol = 'dueno' and otro.perfil_id <> m.perfil_id
     )
  ) then 'unico_dueno' else 'si' end
$$;

-- Todo o nada, en una sola transacción. El servidor ya comprobó la contraseña y borró la foto con la
-- API de Storage; aquí se revisa que de verdad ya no esté. Un administrador no se borra por aquí.
create function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  mi_correo text;
begin
  select lower(u.email) into mi_correo from auth.users u where u.id = yo;
  if mi_correo is null or coalesce(privado.rol_actual()::text, '') not in ('candidato', 'empresa') then
    raise exception 'No puedes borrar esta cuenta' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  -- Mismo candado que quitar_miembro: dos dueños que se van a la vez no dejan sola a la empresa.
  perform 1 from public.organizaciones o
    join public.miembros m on m.organizacion_id = o.id
   where m.perfil_id = yo for update of o;
  if public.puedo_borrar_mi_cuenta() <> 'si' then
    raise exception 'La empresa necesita al menos un dueño' using errcode = 'check_violation', hint = 'ultimo_dueno';
  end if;

  if exists (
    select 1 from storage.objects f where f.bucket_id = 'fotos-candidatos' and f.name like yo::text || '/%'
  ) then
    raise exception 'La foto no se ha borrado' using errcode = 'check_violation', hint = 'foto_sin_borrar';
  end if;

  perform privado.registrar_auditoria('cuenta.borrar', 'perfil', yo::text);

  -- Lo que guarda sus datos sin depender de la cuenta. Lo demás se va en cascada.
  delete from public.headhunting_ternas t where t.candidato_id = yo;
  delete from public.invitaciones_equipo i where i.correo = mi_correo;
  delete from public.correo_outbox c where lower(c.correo) = mi_correo;
  delete from auth.users u where u.id = yo;
end;
$$;

revoke all on function public.puedo_borrar_mi_cuenta(), public.borrar_mi_cuenta()
  from public, anon, authenticated, service_role;
grant execute on function public.puedo_borrar_mi_cuenta(), public.borrar_mi_cuenta() to authenticated;
