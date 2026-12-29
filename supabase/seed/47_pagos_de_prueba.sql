-- Hace de pasarela en tu computadora (D-185): dice que un pago pasó o que no pasó. Vive en la semilla y
-- no en una migración a propósito: en staging y producción esta función no existe. Se borra cuando C
-- conecte la pasarela en modo de prueba.
create or replace function public.simular_pago_cv(p_compra_id uuid, p_resultado text)
returns text
language sql
security definer
set search_path = ''
as $$
  select public.confirmar_compra_cv(c.id, p_resultado, c.monto_centavos)
    from public.cv_compras c
   where c.id = p_compra_id and c.candidato_id = auth.uid()
$$;
revoke all on function public.simular_pago_cv(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.simular_pago_cv(uuid, text) to authenticated;
notify pgrst, 'reload schema';
