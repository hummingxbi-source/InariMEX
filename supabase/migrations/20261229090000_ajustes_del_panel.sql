-- Parte C · cambiar los límites y plazos desde el panel, sin programar (RF-55, D-179).
-- Aquí solo están los que ningún texto de la app repite. Los demás siguen en `config`.

create function privado.ajustes_del_panel()
returns table (clave text, inicial numeric, minimo numeric, maximo numeric, decimales int)
language sql
immutable
set search_path = ''
as $$
  values
    ('vacantes.salario_minimo_mensual', 10588.65, 10588.65, 50000, 2),
    ('vacantes.minimo_para_avisar', 40, 0, 90, 0),
    ('vacantes.dias_recordar_sin_atender', 7, 2, 30, 0),
    ('vacantes.dias_pausar_sin_atender', 14, 3, 60, 0),
    ('talento.cv_en_la_prueba', 10, 1, 100, 0),
    ('talento.cv_por_dia_usuario', 40, 5, 200, 0),
    ('invitaciones.por_dia_empresa', 20, 1, 100, 0),
    ('invitaciones.por_semana_candidato', 3, 1, 20, 0),
    ('plan.dias_de_gracia', 5, 1, 30, 0),
    ('plan.gracias_por_anio', 2, 0, 6, 0),
    ('plan.dias_para_contestar', 30, 7, 90, 0),
    ('reportes.por_dia', 10, 3, 50, 0),
    ('correo_invitaciones_por_dia', 20, 1, 100, 0),
    ('correo_por_direccion_por_dia', 3, 1, 10, 0)
$$;

create function public.ajustes_del_panel()
returns table (clave text, valor numeric, minimo numeric, maximo numeric, decimales int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select a.clave, privado.ajuste_numero(a.clave, a.inicial), a.minimo, a.maximo, a.decimales
      from privado.ajustes_del_panel() a;
end;
$$;

-- Recibe solo lo que cambió: {"clave": número}. Todo o nada.
create function public.poner_ajustes(p_ajustes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n record;
begin
  perform privado.exigir_admin();
  if jsonb_typeof(p_ajustes) is distinct from 'object' then
    raise exception 'Ajustes inválidos' using errcode = 'check_violation', hint = 'ajuste_invalido';
  end if;
  -- Dos administradores a la vez no dejan un par que no cuadre.
  perform pg_advisory_xact_lock(hashtextextended('ajustes_del_panel', 0));
  for n in
    select e.key as clave, e.value as valor, a.inicial, a.minimo, a.maximo, a.decimales
      from jsonb_each(p_ajustes) e
      left join privado.ajustes_del_panel() a on a.clave = e.key
     order by e.key
  loop
    if n.inicial is null or jsonb_typeof(n.valor) <> 'number' then
      raise exception 'Ajuste inválido' using errcode = 'check_violation', hint = 'ajuste_invalido';
    end if;
    if (n.valor #>> '{}')::numeric not between n.minimo and n.maximo
       or (n.valor #>> '{}')::numeric <> round((n.valor #>> '{}')::numeric, n.decimales) then
      raise exception 'Ajuste fuera de rango' using errcode = 'check_violation', hint = 'ajuste_invalido';
    end if;
    -- Sin cambios no se toca, para que la bitácora no anote lo que no pasó.
    continue when privado.ajuste_numero(n.clave, n.inicial) = (n.valor #>> '{}')::numeric;
    insert into public.config as c (clave, valor) values (n.clave, n.valor)
    on conflict (clave) do update set valor = excluded.valor;
  end loop;
  if privado.ajuste_numero('vacantes.dias_pausar_sin_atender', 14)
     <= privado.ajuste_numero('vacantes.dias_recordar_sin_atender', 7) then
    raise exception 'La pausa va después del recordatorio'
      using errcode = 'check_violation', hint = 'pausa_antes_del_recordatorio';
  end if;
end;
$$;

revoke all on function privado.ajustes_del_panel(), public.ajustes_del_panel(), public.poner_ajustes(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.ajustes_del_panel(), public.poner_ajustes(jsonb) to authenticated;

-- La bitácora dice de cuánto a cuánto. La primera vez no hay renglón en `config`: era el inicial.
-- Va después de guardar: con `on conflict`, el aviso de antes de insertar corre aunque luego solo edite.
create or replace function privado.auditar_config()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inicial numeric;
  antes jsonb;
begin
  if tg_op = 'DELETE' then
    perform privado.registrar_auditoria('config.borrar', 'config', old.clave);
    return null;
  end if;
  if tg_op = 'UPDATE' then
    antes := old.valor;
  else
    select a.inicial into inicial from privado.ajustes_del_panel() a where a.clave = new.clave;
    antes := to_jsonb(inicial);
  end if;
  perform privado.registrar_auditoria(
    case when tg_op = 'INSERT' and inicial is null then 'config.crear' else 'config.editar' end,
    'config',
    new.clave,
    case when jsonb_typeof(antes) = 'number' and jsonb_typeof(new.valor) = 'number'
      then jsonb_build_object('de', antes, 'a', new.valor) else '{}'::jsonb end
  );
  return null;
end;
$$;

create function privado.firmar_config()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_por := auth.uid();
  return new;
end;
$$;

revoke all on function privado.firmar_config() from public, anon, authenticated, service_role;

drop trigger config_auditada on public.config;
create trigger config_firmada before insert or update on public.config
  for each row execute function privado.firmar_config();
create trigger config_auditada after insert or update or delete on public.config
  for each row execute function privado.auditar_config();
