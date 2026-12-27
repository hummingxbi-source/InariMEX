-- Parte C · avisar de no acudir a una entrevista en pausa por seguridad (SEGURIDAD-EMPRESAS 5, D-143).
-- La pausa puede venir de la vacante, su sucursal, el lugar de la cita o la empresa.

-- Entrevistas en pausa. `avisada`: a la persona ya se le dijo que no acudiera.
create table public.entrevista_pausas (
  entrevista_id uuid primary key references public.entrevistas (id) on delete cascade,
  avisada boolean not null,
  desde timestamptz not null default now()
);
comment on table public.entrevista_pausas is
  'Parte C. Entrevistas en pausa por seguridad (D-143). Nadie la lee directo.';
alter table public.entrevista_pausas enable row level security;
revoke all on public.entrevista_pausas from public, anon, authenticated, service_role;

create function privado.entrevista_en_pausa(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select 'normal' <> any (array[v.estado_seguridad, s.estado_seguridad, o.estado_seguridad,
                                coalesce(l.estado_seguridad, 'normal')])
    from public.entrevistas e
    join public.postulaciones p on p.id = e.postulacion_id
    join public.vacantes v on v.id = p.vacante_id
    join public.sucursales s on s.id = v.sucursal_id
    join public.organizaciones o on o.id = e.organizacion_id
    left join public.sucursales l on l.id = e.sucursal_id
   where e.id = p_id
$$;

-- Cambia de D-142: en pausa no se invita a nadie. Se guarda y se avisa al reactivar.
create or replace function privado.avisar_entrevista()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidato uuid;
  momento text;
  ref text := 'entrevista:' || new.id;
begin
  if tg_op = 'INSERT' then
    momento := 'agendada';
  elsif new.inicia_en <> old.inicia_en then
    momento := 'cambiada';
  elsif new.estado = 'cancelada' and old.estado <> 'cancelada' then
    momento := 'cancelada';
    delete from public.entrevista_pausas where entrevista_id = new.id;
  else
    return null;
  end if;

  if momento <> 'cancelada' and privado.entrevista_en_pausa(new.id) then
    insert into public.entrevista_pausas (entrevista_id, avisada) values (new.id, false)
    on conflict (entrevista_id) do nothing;
    return null;
  end if;

  if momento = 'agendada' then
    -- "Pasaste a entrevista" sale 10 minutos después: este dice lo mismo y además cuándo.
    perform privado.cancelar_correos('postulacion:' || new.postulacion_id);
  end if;
  perform privado.cancelar_correos(ref);
  if new.inicia_en <= now() then return null; end if;

  -- Con menos de un día, este aviso ya es el recordatorio.
  if momento <> 'cancelada' and new.inicia_en <= now() + interval '24 hours' then
    insert into public.entrevista_recordatorios values (new.id, new.inicia_en)
    on conflict (entrevista_id) do update set inicia_en = excluded.inicia_en;
  end if;

  select p.candidato_id into candidato from public.postulaciones p where p.id = new.postulacion_id;
  -- Si la canceló o se retiró, ya lo sabe.
  if candidato is distinct from auth.uid() then
    perform privado.encolar_correo('entrevista', candidato, null,
      privado.datos_de_entrevista(new.id, 'candidato', momento), ref);
  end if;
  return null;
end;
$$;

-- Toda pausa y toda reactivación deja un renglón en `seguridad_eventos`, después de cambiar el estado.
create function privado.avisar_entrevistas_en_pausa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
  en_pausa boolean;
  momento text;
begin
  for e in
    select x.id, x.postulacion_id, p.candidato_id, z.entrevista_id is not null as marcada, z.avisada
      from public.entrevistas x
      join public.postulaciones p on p.id = x.postulacion_id
      left join public.entrevista_pausas z on z.entrevista_id = x.id
     where x.organizacion_id = new.organizacion_id and x.inicia_en > now()
       and x.estado in ('propuesta', 'confirmada', 'cambio_pedido')
     order by x.id
     for update of x
  loop
    en_pausa := privado.entrevista_en_pausa(e.id);
    -- Con dos pausas encima, quitar una no la reactiva.
    if en_pausa = e.marcada then continue; end if;
    if en_pausa then
      insert into public.entrevista_pausas (entrevista_id, avisada) values (e.id, true);
      momento := 'en_pausa';
    else
      delete from public.entrevista_pausas where entrevista_id = e.id;
      -- Si se agendó durante la pausa, apenas se va a enterar.
      momento := case when e.avisada then 'reactivada' else 'agendada' end;
    end if;
    perform privado.cancelar_correos('entrevista:' || e.id);
    if momento = 'agendada' then
      perform privado.cancelar_correos('postulacion:' || e.postulacion_id);
    end if;
    perform privado.encolar_correo('entrevista', e.candidato_id, null,
      privado.datos_de_entrevista(e.id, 'candidato', momento), 'entrevista:' || e.id);
  end loop;
  return null;
end;
$$;
create trigger avisar_entrevistas_en_pausa after insert on public.seguridad_eventos
  for each row execute function privado.avisar_entrevistas_en_pausa();

revoke all on function privado.entrevista_en_pausa(uuid), privado.avisar_entrevistas_en_pausa()
  from public, anon, authenticated, service_role;
