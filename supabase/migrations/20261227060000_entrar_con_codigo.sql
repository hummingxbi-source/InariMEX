-- Parte C: entrar con un código por correo (RF-03). Ver D-125.

-- Un código tiene 6 números y vive una hora, y Supabase Auth no lo apaga aunque alguien falle muchas veces.
-- El límite del Worker es por minuto: sin este, se podrían probar 300 por hora en una cuenta.
create table public.codigos_de_acceso (
  -- La huella del correo, no el correo: también puede ser de alguien sin cuenta.
  huella text not null check (huella ~ '^[0-9a-f]{64}$'),
  que text not null check (que in ('envio', 'intento')),
  cuantos integer not null default 1,
  desde timestamptz not null default now(),
  primary key (huella, que)
);
comment on table public.codigos_de_acceso is
  'Parte C. Cuántos códigos se mandaron y se probaron por correo en la última hora. Después se borra.';
alter table public.codigos_de_acceso enable row level security;
revoke all on public.codigos_de_acceso from public, anon, authenticated, service_role;

-- Suma uno y dice si todavía se puede: 5 por hora de cada cosa. Con la llave de servicio, porque quien
-- está entrando todavía no tiene sesión.
create function public.contar_codigo(p_correo text, p_que text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cuantos integer;
begin
  delete from public.codigos_de_acceso where desde < now() - interval '1 hour';
  insert into public.codigos_de_acceso as c (huella, que)
  values (privado.huella_de_correo(p_correo), p_que)
  on conflict (huella, que) do update set cuantos = least(c.cuantos + 1, 1000)
  returning c.cuantos into v_cuantos;
  return v_cuantos <= 5;
end;
$$;

-- Pedirle a Supabase Auth un código de entrada para una cuenta sin confirmar le cambia la contraseña.
-- A esas se les manda otra vez el correo de confirmación, que trae un código que sirve igual.
create function public.falta_confirmar(p_correo text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u where u.email = lower(trim(p_correo)) and u.email_confirmed_at is null)
$$;

revoke all on function public.contar_codigo(text, text), public.falta_confirmar(text)
  from public, anon, authenticated, service_role;
grant execute on function public.contar_codigo(text, text), public.falta_confirmar(text) to service_role;
