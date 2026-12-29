-- Parte A · las entrevistas de una postulación, como las ve el candidato (RF-43, RF-99, D-142, D-182).
--
-- `entrevistas` ya se puede leer con la sesión del candidato, pero el domicilio no: RLS solo deja ver
-- una sucursal mientras tenga una vacante publicada. Si la empresa cierra la vacante después de citar a
-- alguien, esa persona se quedaba sin saber a dónde ir. Esta función da los mismos datos que ya van en
-- el correo de la entrevista (`privado.datos_de_entrevista`, de C). No cambia tablas ni funciones de otros.
create function public.mis_entrevistas(p_postulacion_id uuid)
returns table (
  id uuid, numero smallint, modalidad text, inicia_en timestamptz, duracion_min smallint, sucursal text,
  domicilio text, domicilio_verificado boolean, enlace text, quien_recibe text, indicaciones text,
  estado text, puede_pedir_cambio boolean, en_pausa boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.numero, e.modalidad, e.inicia_en, e.duracion_min,
         coalesce(s.nombre_propio, s.nombre_corto),
         -- En pausa por seguridad no se dice a dónde ir ni a dónde conectarse (SEGURIDAD-EMPRESAS, 5).
         case when not x.en_pausa then nullif(concat_ws(', ', s.domicilio, s.municipio, 'CP ' || s.cp), '') end,
         coalesce(s.estado_verificacion = 'verificada', false),
         case when not x.en_pausa then e.enlace end,
         e.quien_recibe, e.indicaciones, e.estado,
         -- Después de estos cambios la empresa ya no puede moverla: pedir otra hora no serviría.
         e.estado in ('propuesta', 'confirmada')
           and e.cambios_horario < privado.ajuste_numero('entrevistas.max_cambios', 2),
         x.en_pausa
    from public.entrevistas e
    join public.postulaciones p on p.id = e.postulacion_id
    left join public.sucursales s on s.id = e.sucursal_id
   cross join lateral (select coalesce(privado.entrevista_en_pausa(e.id), false) as en_pausa) x
   where e.postulacion_id = p_postulacion_id
     and p.candidato_id = auth.uid()
     and privado.rol_actual() = 'candidato'
   order by e.numero
$$;

revoke all on function public.mis_entrevistas(uuid) from public, anon, authenticated, service_role;
grant execute on function public.mis_entrevistas(uuid) to authenticated;
