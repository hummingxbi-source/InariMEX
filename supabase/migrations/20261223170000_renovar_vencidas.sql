-- Parte B · Fase 2 (RF-21, D-107). Arreglo de "Renovar 30 días" en vacantes ya vencidas.
-- La tarea diaria de las 7:00 (D-082) deja en 'vencida' las vacantes que cumplieron su plazo, y
-- renovar solo aceptaba 'publicada' o 'pausada', así que después de esa hora el botón daba error.
-- Ahora acepta 'vencida' y la regresa a 'publicada' extendiendo 30 días; el trigger permite esa
-- transición solo cuando la nueva vigencia queda a futuro (renovación real, no un cambio manual).

create or replace function public.renovar_vacante(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  nueva timestamptz;
begin
  if not privado.atiendo_vacante(p_id) then
    raise exception 'La vacante no es de tu equipo'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  if privado.mi_rol_en_organizacion() = 'reclutador' then
    raise exception 'Tu rol no puede renovar la vacante'
      using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;
  update public.vacantes
     set vence_en = now() + interval '30 days',
         estado = case when estado = 'vencida' then 'publicada' else estado end
   where id = p_id and estado in ('publicada', 'pausada', 'vencida')
   returning vence_en into nueva;
  if nueva is null then
    raise exception 'Solo se renueva una vacante publicada, pausada o vencida'
      using errcode = 'check_violation', hint = 'no_renovable';
  end if;
  return nueva;
end;
$$;

revoke all on function public.renovar_vacante(uuid) from public, anon;
grant execute on function public.renovar_vacante(uuid) to authenticated;

-- Se permite la transición vencida -> publicada (solo al renovar, con vigencia a futuro). El resto
-- del trigger queda igual que en 20261219120000; solo se agrega esa línea.
create or replace function privado.reglas_vacante()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  anterior text := case when tg_op = 'INSERT' then 'borrador' else old.estado end;
  pedido text := new.estado;
  es_usuario boolean := (select auth.uid()) is not null;
  es_admin boolean := privado.es_admin();
  plan_hoy text;
  sueldo_minimo numeric;
begin
  if tg_op = 'UPDATE' then
    if new.organizacion_id is distinct from old.organizacion_id then
      raise exception 'Una vacante no cambia de empresa' using errcode = 'check_violation';
    end if;
    if new.sucursal_id is distinct from old.sucursal_id and old.estado <> 'borrador' then
      raise exception 'Solo un borrador cambia de sucursal' using errcode = 'check_violation';
    end if;
  end if;

  if es_usuario and anterior is distinct from pedido then
    -- El reclutador prepara borradores; publicar, pausar y cerrar es del dueño o el encargado.
    if privado.mi_rol_en_organizacion() = 'reclutador' then
      raise exception 'Tu rol no puede cambiar el estado de la vacante'
        using errcode = 'insufficient_privilege', hint = 'sin_permiso';
    end if;

    if not (
      (anterior = 'borrador' and pedido = 'publicada')
      or (anterior = 'en_revision' and pedido = 'borrador')
      or (anterior = 'publicada' and pedido = 'pausada')
      or (anterior = 'pausada' and pedido = 'publicada')
      or (anterior in ('en_revision', 'publicada', 'pausada') and pedido = 'cerrada')
      or (anterior = 'vencida' and pedido = 'publicada' and new.vence_en > now())
      or (es_admin and anterior = 'en_revision' and pedido = 'publicada')
    ) then
      raise exception 'No se puede pasar la vacante de % a %', anterior, pedido
        using errcode = 'check_violation';
    end if;

    if anterior = 'pausada' and pedido = 'publicada' and old.vence_en <= now() then
      raise exception 'La vacante ya venció; renuévala' using errcode = 'check_violation';
    end if;

    -- Al renovar una vencida (anterior = 'vencida') se restaura, no se re-gatea como publicación nueva (D-107).
    if pedido = 'publicada' and not es_admin and anterior <> 'vencida' then
      if not exists (select 1 from public.organizaciones e where e.id = new.organizacion_id and e.estado_verificacion = 'verificada') then
        raise exception 'La empresa todavía no está verificada'
          using errcode = 'check_violation', hint = 'empresa_sin_verificar';
      end if;
      if new.sucursal_id not in (select privado.mis_sucursales_activas()) then
        raise exception 'La empresa o la sucursal está en pausa'
          using errcode = 'check_violation', hint = 'empresa_pausada';
      end if;
      if not exists (
        select 1 from public.sucursales s
         where s.id = new.sucursal_id and s.estado = 'activa' and s.estado_verificacion = 'verificada'
      ) then
        raise exception 'El domicilio de la sucursal todavía no está verificado'
          using errcode = 'check_violation', hint = 'sucursal_sin_verificar';
      end if;
      select p.estado into plan_hoy from privado.plan_de(new.organizacion_id) p;
      -- En los días de gracia no se publican nuevas, pero sí se reactiva una pausada.
      if plan_hoy not in ('prueba', 'activo')
         and not (plan_hoy = 'pago_pendiente' and anterior = 'pausada') then
        raise exception 'La empresa no tiene un plan activo'
          using errcode = 'check_violation', hint = 'sin_plan';
      end if;
      if cardinality(new.prestaciones) = 0 and new.contrato is distinct from 'honorarios' then
        raise exception 'Elige al menos las prestaciones de ley'
          using errcode = 'check_violation', hint = 'faltan_prestaciones';
      end if;
      -- Más de 50 plazas: se permite, con revisión de Luis.
      if anterior = 'borrador' and new.plazas > 50 then
        new.estado := 'en_revision';
        new.enviada_a_revision_en := now();
      end if;
    end if;
  end if;

  -- RF-106: nadie anuncia tiempo completo debajo del salario mínimo. Se revisa al publicar y al
  -- cambiar el sueldo de una que ya salió.
  if es_usuario and new.estado in ('publicada', 'en_revision') and new.jornada = 'tiempo_completo'
     and (tg_op = 'INSERT' or new.estado is distinct from old.estado
          or new.sueldo_min is distinct from old.sueldo_min or new.jornada is distinct from old.jornada) then
    sueldo_minimo := privado.ajuste_numero('vacantes.salario_minimo_mensual', 10588.65);
    if new.sueldo_min < sueldo_minimo then
      raise exception 'El sueldo está debajo del salario mínimo (%)', sueldo_minimo
        using errcode = 'check_violation', hint = 'sueldo_debajo_del_minimo';
    end if;
  end if;

  -- Fechas y slug: los pone la base (aplica también a la semilla y a la llave de servicio).
  if new.estado = 'publicada' and anterior not in ('publicada', 'pausada') then
    new.publicada_en := coalesce(case when es_usuario then null else new.publicada_en end, now());
    new.vence_en := case when es_usuario then null else new.vence_en end;
  end if;
  if new.publicada_en is not null and new.vence_en is null then
    new.vence_en := new.publicada_en + interval '30 days';
  end if;
  -- El sufijo sale del final del id (aleatorio) para que dos vacantes iguales no choquen.
  if new.publicada_en is not null and new.slug is null then
    new.slug := privado.a_slug(new.titulo || ' ' || coalesce(new.municipio, ''))
      || '-' || right(replace(new.id::text, '-', ''), 6);
  end if;
  if new.estado = 'cerrada' and anterior <> 'cerrada' then
    new.cerrada_en := now();
  end if;

  return new;
end;
$$;
