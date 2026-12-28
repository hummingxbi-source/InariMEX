-- Parte C · lo que se guardaba sin fecha de salida (RNF-40, RNF-41, D-166). La tabla completa está en
-- docs/DATOS-PERSONALES.md. Plazos en `config`; 0 apaga esa parte:
--   limpieza.dias_sin_confirmar (30), limpieza.dias_registro_de_accesos (90),
--   limpieza.dias_avisos (180) y limpieza.dias_sesion_sin_usar (365, como los dispositivos).

-- Corre cada día, después de la limpieza de archivos. Si una parte falla, las demás siguen.
create function public.olvidar_vencidos()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  dias numeric;
  cuenta uuid;
  cuentas integer := 0;
  accesos integer := 0;
  avisos integer := 0;
  sesiones integer := 0;
  fallidas integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('olvidar_vencidos', 0));

  -- Quien escribió un correo y nunca lo confirmó. Pudo ser el correo de otra persona.
  dias := privado.ajuste_numero('limpieza.dias_sin_confirmar', 30);
  if dias > 0 then
    for cuenta in
      select u.id from auth.users u
        join public.perfiles p on p.id = u.id and p.rol in ('candidato', 'empresa')
       where u.email_confirmed_at is null and u.last_sign_in_at is null
         and u.created_at < now() - dias * interval '1 day'
         -- Pidió hace poco otro correo para confirmar: todavía le interesa.
         and coalesce(u.confirmation_sent_at, u.created_at) < now() - dias * interval '1 day'
       order by u.created_at limit 500
    loop
      begin
        perform privado.eliminar_cuenta(cuenta, '{"sin_confirmar": true}');
        cuentas := cuentas + 1;
      exception when others then
        raise warning 'olvidar_vencidos: no se pudo borrar una cuenta (%)', sqlstate;
        fallidas := fallidas + 1;
      end;
    end loop;
  end if;

  -- Supabase Auth anota cada entrada con el correo de la persona, y no lo quita al borrar la cuenta.
  begin
    dias := privado.ajuste_numero('limpieza.dias_registro_de_accesos', 90);
    delete from auth.audit_log_entries a
     where (dias > 0 and a.created_at < now() - dias * interval '1 day')
        or not exists (
          select 1 from auth.users u
           where u.id::text = coalesce(a.payload #>> '{traits,user_id}', a.payload ->> 'actor_id'));
    get diagnostics accesos = row_count;
  exception when others then
    raise warning 'olvidar_vencidos: registro de accesos (%)', sqlstate;
    fallidas := fallidas + 1;
  end;

  begin
    dias := privado.ajuste_numero('limpieza.dias_avisos', 180);
    if dias > 0 then
      delete from public.avisos a where a.creado_en < now() - dias * interval '1 day';
      get diagnostics avisos = row_count;
    end if;
  exception when others then
    raise warning 'olvidar_vencidos: avisos (%)', sqlstate;
    fallidas := fallidas + 1;
  end;

  -- Guardan la conexión y el navegador. Quien regrese después de un año vuelve a entrar.
  begin
    dias := privado.ajuste_numero('limpieza.dias_sesion_sin_usar', 365);
    if dias > 0 then
      delete from auth.sessions s
       where greatest(s.created_at, s.refreshed_at at time zone 'utc') < now() - dias * interval '1 day';
      get diagnostics sesiones = row_count;
    end if;
  exception when others then
    raise warning 'olvidar_vencidos: sesiones (%)', sqlstate;
    fallidas := fallidas + 1;
  end;

  return jsonb_build_object('cuentas', cuentas, 'accesos', accesos, 'avisos', avisos,
    'sesiones', sesiones, 'fallidas', fallidas);
end;
$$;
revoke all on function public.olvidar_vencidos() from public, anon, authenticated;
grant execute on function public.olvidar_vencidos() to service_role;

comment on table public.avisos is
  'Parte C. Centro de avisos: cada quien lee los suyos y los marca como leídos. Los escriben los disparadores. Se borran a los 180 días.';
