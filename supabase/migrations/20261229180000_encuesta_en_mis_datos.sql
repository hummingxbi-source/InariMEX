-- Parte A, sobre una función de C (REQUIERE SU APROBACIÓN) · la encuesta de entrevista en "Descargar mis
-- datos" (RF-06, D-121, D-195). Es la versión de 20261229160000 con la sección 23 al final. Lo demás no cambia.
create or replace function public.mis_datos()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  zona constant text := 'America/Mexico_City';
  yo constant uuid := auth.uid();
  mi_rol constant text := privado.rol_actual()::text;
  r json;
begin
  if yo is null or mi_rol is null or mi_rol not in ('candidato', 'empresa') then
    raise exception 'Solo para candidatos y empresas' using errcode = 'insufficient_privilege', hint = 'sin_permiso';
  end if;

  with secciones (orden, para, titulo, filas) as (
    select 1, null, 'Tu cuenta', (select json_agg(t) from (
      select p.nombre as "Nombre", u.email as "Correo",
             case p.rol::text when 'candidato' then 'Busco trabajo' else 'Busco personal' end as "Tipo de cuenta",
             (p.creado_en at time zone zona)::date as "Te registraste el"
        from public.perfiles p join auth.users u on u.id = p.id where p.id = yo) t)
    union all
    select 2, null, 'Lo que aceptaste', (select json_agg(t) from (
      select case c.documento when 'aviso_privacidad' then 'Aviso de privacidad' when 'terminos' then 'Términos'
                              else 'Ser mayor de 18 años' end as "Documento",
             c.version as "Versión", (c.aceptado_en at time zone zona)::date as "Fecha"
        from public.consentimientos c where c.usuario_id = yo order by c.aceptado_en, c.id) t)
    union all
    select 3, 'candidato', 'Tu CV', (select json_agg(t) from (
      select c.puesto_deseado as "Puesto que buscas", c.sector as "Sector", c.municipio as "Municipio",
             d.codigo_postal as "Código postal", d.colonia as "Colonia", k.celular as "Celular", c.resumen as "Sobre ti", c.sueldo_min as "Sueldo desde", c.sueldo_max as "Sueldo hasta",
             (select array_agg(replace(x, '_', ' ')) from unnest(c.turnos) x) as "Turnos",
             replace(c.disponibilidad, '_', ' ') as "Cuándo puedes empezar",
             c.traslado_min as "Minutos de traslado", c.habilidades as "Habilidades", c.idiomas as "Idiomas",
             (select array_agg(replace(x, '_', ' ')) from jsonb_array_elements_text(coalesce(c.campos_sector -> 'esquemaGuardia', '[]')) x) as "Guardias",
             (select array_agg(replace(x, '_', ' ')) from jsonb_array_elements_text(coalesce(c.campos_sector -> 'area', '[]')) x) as "Áreas",
             (c.campos_sector ->> 'apertura')::boolean as "Puedes abrir", (c.campos_sector ->> 'cierre')::boolean as "Puedes cerrar",
             (c.campos_sector ->> 'turnoPartido')::boolean as "Turno partido",
             (select array_agg(replace(x, '_', ' ')) from jsonb_array_elements_text(coalesce(c.campos_sector -> 'nivel', '[]')) x) as "Niveles", (select array_agg(replace(x, '_', ' ')) from jsonb_array_elements_text(coalesce(c.campos_sector -> 'materia', '[]')) x) as "Materias",
             c.campos_sector ->> 'horasLibres' as "Horas libres a la semana",
             c.sin_experiencia as "Sin experiencia", c.visible as "Las empresas te pueden encontrar",
             c.foto_path is not null as "Tienes foto guardada",
             (c.actualizado_en at time zone zona)::date as "Último cambio"
        from public.candidatos c left join public.candidato_contacto k on k.candidato_id = c.perfil_id
        left join public.candidato_ubicacion d on d.candidato_id = c.perfil_id
       where c.perfil_id = yo) t)
    union all
    select 4, 'candidato', 'Tu experiencia', (select json_agg(t) from (
      select e.puesto as "Puesto", e.empresa as "Empresa", e.inicio as "Desde", e.fin as "Hasta", e.actividades as "Actividades"
        from public.experiencias e where e.candidato_id = yo order by e.inicio desc, e.id) t)
    union all
    select 5, 'candidato', 'Tus estudios', (select json_agg(t) from (
      select f.grado as "Grado", f.escuela as "Escuela", f.carrera as "Carrera", f.inicio as "Desde", f.fin as "Hasta",
             f.en_curso as "En curso", f.cedula as "Cédula"
        from public.formaciones f where f.candidato_id = yo order by f.creado_en, f.id) t)
    union all
    select 6, 'candidato', 'Tus certificaciones', (select json_agg(t) from (
      select c.nombre as "Nombre", c.emisor as "Quién la dio", c.anio as "Año"
        from public.certificaciones c where c.candidato_id = yo order by c.creado_en, c.id) t)
    union all
    select 7, 'candidato', 'Tus postulaciones', (select json_agg(t) from (
      select v.titulo as "Vacante", o.nombre_comercial as "Empresa",
             case p.estado when 'descartado' then 'la empresa siguió con otros perfiles'
                           else replace(p.estado, '_', ' ') end as "Cómo va",
             (p.creado_en at time zone zona)::date as "Te postulaste el", p.video_uid is not null as "Mandaste video",
             (select array_agg(x.nota order by x.creado_en, x.id) from public.postulacion_eventos x
               where x.postulacion_id = p.id and x.nota is not null) as "Mensajes de la empresa"
        from public.postulaciones p
        join public.vacantes v on v.id = p.vacante_id
        join public.organizaciones o on o.id = p.organizacion_id
       where p.candidato_id = yo order by p.creado_en desc, p.id) t)
    union all
    select 8, 'candidato', 'Tus entrevistas', (select json_agg(t) from (
      select o.nombre_comercial as "Empresa", to_char(e.inicia_en at time zone zona, 'YYYY-MM-DD HH24:MI') as "Cuándo",
             e.modalidad as "Cómo", replace(e.estado, '_', ' ') as "Estado", e.respuesta as "Tu respuesta"
        from public.entrevistas e
        join public.postulaciones p on p.id = e.postulacion_id
        join public.organizaciones o on o.id = e.organizacion_id
       where p.candidato_id = yo order by e.inicia_en desc, e.id) t)
    union all
    select 9, 'candidato', 'Empresas que te invitaron', (select json_agg(t) from (
      select o.nombre_comercial as "Empresa", v.titulo as "Vacante", replace(i.estado, '_', ' ') as "Estado",
             (i.creado_en at time zone zona)::date as "Fecha"
        from public.invitaciones i
        join public.vacantes v on v.id = i.vacante_id
        join public.organizaciones o on o.id = i.organizacion_id
       where i.candidato_id = yo order by i.creado_en desc, i.id) t)
    union all
    select 10, 'candidato', 'Vacantes que guardaste', (select json_agg(t) from (
      select v.titulo as "Vacante", (g.creado_en at time zone zona)::date as "Fecha"
        from public.vacantes_guardadas g join public.vacantes v on v.id = g.vacante_id
       where g.candidato_id = yo order by g.creado_en desc, v.id) t)
    union all
    select 11, 'candidato', 'Vacantes que viste', (select json_agg(t) from (
      select v.titulo as "Vacante", (g.creado_en at time zone zona)::date as "Fecha"
        from public.vacante_vistas g join public.vacantes v on v.id = g.vacante_id
       where g.candidato_id = yo order by g.creado_en desc, v.id) t)
    union all
    select 12, 'empresa', 'Tu lugar en la empresa', (select json_agg(t) from (
      select o.nombre_comercial as "Empresa", case m.rol when 'dueno' then 'dueño' else m.rol end as "Rol",
             m.puesto as "Puesto", m.celular as "Celular", (m.creado_en at time zone zona)::date as "Desde"
        from public.miembros m join public.organizaciones o on o.id = m.organizacion_id where m.perfil_id = yo) t)
    union all
    select 13, 'empresa', 'Empresas a las que pediste entrar', (select json_agg(t) from (
      select o.nombre_comercial as "Empresa", s.estado as "Estado", (s.creado_en at time zone zona)::date as "Fecha"
        from public.solicitudes_acceso s join public.organizaciones o on o.id = s.organizacion_id
       where s.perfil_id = yo order by s.creado_en desc, s.id) t)
    union all
    select 14, null, 'Reportes que hiciste', (select json_agg(t) from (
      select (x.creado_en at time zone zona)::date as "Fecha", m.texto as "Motivo", x.relato as "Lo que contaste",
             case x.estado when 'abierto' then 'en revisión' else 'cerrado' end as "Estado"
        from public.reportes x left join public.reporte_motivos m on m.clave = x.motivo and m.tipo = x.tipo
       where x.reporta_id = yo order by x.creado_en desc, x.id) t)
    union all
    select 15, null, 'Correos que elegiste', (select json_agg(t) from (
      select a.categoria as "Correos de", a.frecuencia as "Cada cuándo"
        from public.preferencias_aviso a where a.perfil_id = yo order by a.categoria) t)
    union all
    select 16, null, 'Dispositivos donde entraste', (select json_agg(t) from (
      select d.nombre as "Dispositivo", (d.creado_en at time zone zona)::date as "Primera vez",
             (d.visto_en at time zone zona)::date as "Última vez"
        from public.dispositivos d where d.perfil_id = yo order by d.visto_en desc, d.id) t)
    union all
    select 17, 'candidato', 'Tus mensajes con empresas', (select json_agg(t) from (
      select v.titulo as "Vacante", o.nombre_comercial as "Empresa",
             case x.autor_rol when 'candidato' then 'tú' else 'la empresa' end as "Quién escribió",
             (x.creado_en at time zone zona)::date as "Fecha", x.texto as "Mensaje"
        from public.mensajes x
        join public.postulaciones p on p.id = x.postulacion_id
        join public.vacantes v on v.id = p.vacante_id
        join public.organizaciones o on o.id = p.organizacion_id
       where p.candidato_id = yo order by p.creado_en desc, x.creado_en, x.id) t)
    union all
    select 18, 'empresa', 'Mensajes que escribiste', (select json_agg(t) from (
      select v.titulo as "Vacante", (x.creado_en at time zone zona)::date as "Fecha", x.texto as "Mensaje"
        from public.mensajes x
        join public.postulaciones p on p.id = x.postulacion_id
        join public.vacantes v on v.id = p.vacante_id
       where x.autor_id = yo order by x.creado_en, x.id) t)
    union all
    select 19, 'empresa', 'Respuestas que diste a un reporte', (select json_agg(t) from (
      select (x.creado_en at time zone zona)::date as "Fecha", x.texto as "Lo que contestaste"
        from public.reporte_respuestas x where x.creado_por = yo order by x.creado_en, x.id) t)
    union all
    select 20, 'candidato', 'Lo que compraste', (select json_agg(t) from (
      select 'CV en PDF, diseño ' || case v.diseno when 'clasico' then 'Clásico' when 'moderno' then 'Moderno' else 'Compacto' end as "Qué",
             c.monto_centavos / 100.0 as "Total en pesos",
             case c.estado when 'pendiente' then 'pago en proceso' when 'pagada' then 'pagado' else 'el pago no pasó' end as "Estado",
             (c.creado_en at time zone zona)::date as "Fecha", (c.vigente_hasta at time zone zona)::date as "Se puede descargar hasta",
             v.foto is not null as "Guardamos una copia con tu foto"
        from public.cv_compras c join public.cv_versiones v on v.id = c.version_id
       where c.candidato_id = yo order by c.creado_en desc, c.id) t)
    union all
    select 21, 'candidato', 'Empresas a las que les ocultaste tu CV', (select json_agg(t) from (
      select o.nombre_comercial as "Empresa", (h.creado_en at time zone zona)::date as "Desde"
        from public.candidato_empresas_ocultas h join public.organizaciones o on o.id = h.organizacion_id
       where h.candidato_id = yo order by h.creado_en desc, o.id) t)
    union all
    select 22, 'candidato', 'Cuando te preguntamos si sigues buscando', (select json_agg(t) from (
      select (b.preguntado_en at time zone zona)::date as "Te preguntamos el", (b.respondido_en at time zone zona)::date as "Contestaste el",
             (b.oculto_en at time zone zona)::date as "Dejaste de salir en las búsquedas el"
        from public.candidato_sigue_buscando b where b.candidato_id = yo) t)
    union all
    select 23, 'candidato', 'Lo que contestaste después de tus entrevistas', (select json_agg(t) from (
      select v.titulo as "Vacante", o.nombre_comercial as "Empresa", (q.contestada_en at time zone zona)::date as "Contestaste el",
             case q.se_hizo when 'si' then 'sí' when 'no_fui' then 'no fuiste' else 'la empresa no llegó' end as "Se hizo la entrevista",
             q.como_se_acordo as "Fue en el lugar o por el medio acordado",
             case q.como_se_anuncio when 'si' then 'sí' when 'cambio_algo' then 'cambió algo' else q.como_se_anuncio end as "Era como se anunció",
             case q.con_respeto when 'si' then 'sí' when 'mas_o_menos' then 'más o menos' else q.con_respeto end as "Te trataron con respeto",
             q.pidieron_dinero as "Te pidieron dinero o tus documentos", q.se_sintio_seguro as "Sentiste seguridad",
             q.le_respondieron as "Te dieron una respuesta"
        from public.encuestas_entrevista q
        join public.postulaciones p on p.id = q.postulacion_id
        join public.vacantes v on v.id = p.vacante_id
        join public.organizaciones o on o.id = q.organizacion_id
       where p.candidato_id = yo order by q.contestada_en desc, q.postulacion_id) t)
  )
  select json_agg(json_build_object('titulo', s.titulo, 'filas', coalesce(s.filas, '[]'::json)) order by s.orden)
    into r from secciones s where s.para is null or s.para = mi_rol;

  perform privado.registrar_auditoria('cuenta.datos', 'perfil', yo::text);
  return r;
end;
$$;
