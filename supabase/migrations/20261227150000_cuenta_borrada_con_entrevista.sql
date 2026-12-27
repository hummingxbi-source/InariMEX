-- Parte C · si alguien borra su cuenta con una entrevista agendada, la empresa se entera (D-148). Vale igual cuando la
-- borra un administrador. Lo demás de `eliminar_cuenta` no cambia.

CREATE OR REPLACE FUNCTION privado.eliminar_cuenta(p_id uuid, p_detalle jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  su_correo text;
  e record;
begin
  select lower(u.email) into su_correo from auth.users u where u.id = p_id;

  -- Mismo candado que quitar_miembro: dos dueños que se van a la vez no dejan sola a la empresa.
  perform 1 from public.organizaciones o
    join public.miembros m on m.organizacion_id = o.id
   where m.perfil_id = p_id for update of o;
  if privado.es_unico_dueno(p_id) then
    raise exception 'La empresa necesita al menos un dueño' using errcode = 'check_violation', hint = 'ultimo_dueno';
  end if;

  if exists (
    select 1 from storage.objects f where f.bucket_id = 'fotos-candidatos' and f.name like p_id::text || '/%'
  ) then
    raise exception 'La foto no se ha borrado' using errcode = 'check_violation', hint = 'foto_sin_borrar';
  end if;

  perform privado.registrar_auditoria('cuenta.borrar', 'perfil', p_id::text, p_detalle);

  -- Sus entrevistas se van con la cuenta: antes, que nadie lo espere (D-148).
  for e in
    select x.id from public.entrevistas x join public.postulaciones p on p.id = x.postulacion_id
     where p.candidato_id = p_id and x.estado in ('propuesta', 'confirmada', 'cambio_pedido') and x.inicia_en > now()
     for update of x
  loop
    perform privado.cancelar_correos('entrevista:' || e.id), privado.cancelar_correos('respuesta_entrevista:' || e.id);
    perform privado.encolar_correo('entrevista', q.perfil_id, null,
              privado.datos_de_entrevista(e.id, 'empresa', 'sin_cuenta'))
       from privado.equipo_de_entrevista(e.id) q;
  end loop;

  -- Lo que guarda sus datos sin depender de la cuenta. Lo demás se va en cascada.
  delete from public.headhunting_ternas t where t.candidato_id = p_id;
  delete from public.invitaciones_equipo i where i.correo = su_correo;
  delete from public.correo_outbox c where lower(c.correo) = su_correo;
  delete from auth.users u where u.id = p_id;
end;
$function$;
