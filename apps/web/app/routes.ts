import { index, layout, prefix, type RouteConfig, route } from "@react-router/dev/routes";

// Mapa de rutas de toda la app. Cada parte agrega aquí las suyas (ver CONTRIBUTING.md).
export default [
  index("routes/inicio.tsx"),

  // Parte C · acceso
  route("registro", "routes/(publico)/registro.tsx"),
  route("confirmar", "routes/(publico)/confirmar.tsx"),
  route("entrar", "routes/(publico)/entrar.tsx"),
  route("entrar/codigo", "routes/(publico)/entrar-codigo.tsx"),
  route("recuperar", "routes/(publico)/recuperar.tsx"),
  route("restablecer", "routes/(publico)/restablecer.tsx"),
  route("vacantes-cerca", "routes/(publico)/vacantes-cerca.tsx"),
  route("salir", "routes/(publico)/salir.ts"),

  // Parte C · páginas públicas de empleos y lo que leen los buscadores
  route("empleos/:sector?/:municipio?", "routes/(publico)/empleos.tsx"),
  route("ayuda", "routes/(publico)/ayuda.tsx"),
  route("sitemap.xml", "routes/(publico)/sitemap.ts"),
  route("robots.txt", "routes/(publico)/robots.ts"),

  // Parte C · avisos
  route("avisos", "routes/avisos/lista.tsx"),
  route("avisos/cuantos", "routes/avisos/cuantos.ts"),
  route("avisos/preferencias", "routes/avisos/preferencias.tsx"),
  route("avisos/baja/:llave", "routes/avisos/baja.tsx"),

  // Parte C · mi cuenta
  route("cuenta", "routes/cuenta/inicio.tsx"),
  route("cuenta/correo", "routes/cuenta/correo.tsx"),
  route("cuenta/contrasena", "routes/cuenta/contrasena.tsx"),
  route("cuenta/dispositivos", "routes/cuenta/dispositivos.tsx"),
  route("cuenta/datos", "routes/cuenta/datos.tsx"),
  route("cuenta/datos/archivo", "routes/cuenta/datos-archivo.ts"),
  route("cuenta/borrar", "routes/cuenta/borrar.tsx"),
  route("cuenta/borrada", "routes/cuenta/borrada.tsx"),

  // Parte C · reportar una vacante o a quien se postuló
  route("reportar/:tipo/:id", "routes/reportar/reportar.tsx"),

  // Parte C · video de la postulación
  route("video/subir", "routes/video/subir.ts"),
  route("video/simulador/:uid", "routes/video/simulador.ts"),
  route("video/:id", "routes/video/ver.tsx"),

  // Parte A · candidato
  ...prefix("candidato", [
    index("routes/candidato/inicio.tsx"),
    route("cv", "routes/candidato/mi-cv.tsx"),
    route("cv/listo", "routes/candidato/cv-listo.tsx"),
    route("vacantes", "routes/candidato/vacantes.tsx"),
    route("vacantes/:id", "routes/candidato/vacante.tsx"),
    route("vacantes/guardadas", "routes/candidato/guardadas.tsx"),
    route("vacantes/:id/guardar", "routes/candidato/vacante-guardar.tsx"),
    route("vacantes/:id/empresa", "routes/candidato/vacante-empresa.tsx"),
    route("vacantes/:id/postularme", "routes/candidato/vacante-postularme.tsx"),
    route("vacantes/:id/vista", "routes/candidato/vacante-vista.ts"),
    route("mensajes/sin-leer", "routes/candidato/mensajes-sin-leer.ts"),
    route("postulaciones", "routes/candidato/postulaciones.tsx"),
    route("postulaciones/:id", "routes/candidato/postulacion.tsx"),
    route("invitaciones/:id/rechazar", "routes/candidato/invitacion-rechazar.ts"),
    route("cv/datos", "routes/candidato/cv-datos.tsx"),
    route("cv/experiencia", "routes/candidato/cv-experiencia.tsx"),
    route("cv/formacion", "routes/candidato/cv-formacion.tsx"),
    route("cv/puesto", "routes/candidato/cv-puesto.tsx"),
    route("cv/diseno", "routes/candidato/cv-diseno.tsx"),
    route("cv/foto", "routes/candidato/cv-foto.ts"),
    route("cv/privacidad", "routes/candidato/cv-privacidad.tsx"),
    route("cv/pdf", "routes/candidato/cv-pdf.tsx"),
    route("cv/compras", "routes/candidato/cv-compras.tsx"),
    route("cv/compras/:id", "routes/candidato/cv-compra.tsx"),
    route("cv/compras/:id/archivo", "routes/candidato/cv-compra-archivo.ts"),
    route("cv/pago-de-prueba/:id", "routes/candidato/cv-pago-de-prueba.tsx"),
    route("vacantes/:id/logo", "routes/candidato/vacante-logo.ts"),
  ]),

  // Parte B · empresa. Todo va dentro de marco.tsx, que carga el menú del panel (D-076); el mapa y
  // la ubicación son recursos sin pantalla.
  ...prefix("empresa", [
    route("mapa/*", "routes/empresa/mapa.ts"),
    route("ubicacion", "routes/empresa/ubicacion.ts"),
    route("verificacion/documento", "routes/empresa/documento.ts"),
    route("verificacion/constancia", "routes/empresa/constancia.ts"),
    route("factura/:id/:tipo", "routes/empresa/factura.ts"),
    route("vacantes/:id/postulantes/:postulacionId/foto", "routes/empresa/postulante-foto.ts"),
    layout("routes/empresa/marco.tsx", [
      index("routes/empresa/inicio.tsx"),
      route("empezar", "routes/empresa/empezar.tsx"),
      route("acceso", "routes/empresa/acceso.tsx"),
      route("perfil", "routes/empresa/perfil.tsx"),
      route("mis-datos", "routes/empresa/mis-datos.tsx"),
      route("equipo", "routes/empresa/equipo.tsx"),
      route("equipo/invitar", "routes/empresa/equipo-invitar.tsx"),
      route("equipo/:id", "routes/empresa/equipo-persona.tsx"),
      route("verificacion", "routes/empresa/verificacion.tsx"),
      route("verificacion/domicilio", "routes/empresa/verificacion-domicilio.tsx"),
      route("verificacion/contacto", "routes/empresa/verificacion-contacto.tsx"),
      route("verificacion/identificacion", "routes/empresa/verificacion-identificacion.tsx"),
      route("verificacion/revisar", "routes/empresa/verificacion-revisar.tsx"),
      route("sucursales", "routes/empresa/sucursales.tsx"),
      route("sucursales/nueva", "routes/empresa/sucursal.tsx", { id: "empresa-sucursal-nueva" }),
      route("sucursales/:id", "routes/empresa/sucursal.tsx", { id: "empresa-sucursal" }),
      route("vacantes", "routes/empresa/vacantes.tsx"),
      route("vacantes/nueva", "routes/empresa/vacante-puesto.tsx", { id: "empresa-vacante-nueva" }),
      route("vacantes/:id", "routes/empresa/vacante.tsx"),
      route("vacantes/:id/puesto", "routes/empresa/vacante-puesto.tsx", {
        id: "empresa-vacante-puesto",
      }),
      route("vacantes/:id/condiciones", "routes/empresa/vacante-condiciones.tsx"),
      route("vacantes/:id/requisitos", "routes/empresa/vacante-requisitos.tsx"),
      route("vacantes/:id/revisar", "routes/empresa/vacante-revisar.tsx"),
      route("vacantes/:id/publicada", "routes/empresa/vacante-publicada.tsx"),
      route("vacantes/:id/postulantes", "routes/empresa/postulantes.tsx"),
      route("vacantes/:id/postulantes/:postulacionId", "routes/empresa/postulante.tsx"),
      route("comparativo", "routes/empresa/comparativo.tsx"),
      route("cv-abiertos", "routes/empresa/cv-abiertos.tsx"),
      route("seguridad", "routes/empresa/seguridad.tsx"),
      route("pagos", "routes/empresa/pagos.tsx"),
      route("talento", "routes/empresa/talento.tsx"),
      route("talento/recorrido", "routes/empresa/recorrido.tsx"),
      route("talento/:candidatoId", "routes/empresa/talento-perfil.tsx"),
      route("plan", "routes/empresa/plan.tsx"),
      route("headhunting", "routes/empresa/headhunting.tsx"),
    ]),
  ]),

  // Parte C · administración
  ...prefix("admin", [
    index("routes/admin/inicio.tsx"),
    route("segundo-factor", "routes/admin/segundo-factor.tsx"),
    route("tablero", "routes/admin/tablero.tsx"),
    route("salud", "routes/admin/salud.tsx"),
    route("coincidencia", "routes/admin/coincidencia.tsx"),
    route("pre-registros", "routes/admin/pre-registros.tsx"),
    route("exportar", "routes/admin/exportar.tsx"),
    route("exportar/:lista", "routes/admin/exportar-lista.ts"),
    route("bitacora", "routes/admin/bitacora.tsx"),
    route("usuarios", "routes/admin/usuarios.tsx"),
    route("usuarios/:id", "routes/admin/usuario.tsx"),
    route("revisiones/:tipo/:id", "routes/admin/revision.tsx"),
    route("reportes/:id", "routes/admin/reporte.tsx"),
    route("reportes/:id/evidencia/:archivo", "routes/admin/evidencia.ts"),
    route("headhunting", "routes/admin/headhunting.tsx"),
    route("headhunting/:id", "routes/admin/headhunting-solicitud.tsx"),
    route("empresas/:id", "routes/admin/empresa.tsx"),
    route("empresas/:id/documento/:documento", "routes/admin/documento.ts"),
  ]),

  route("api/correos", "routes/api/correos.ts"),
  route("api/medicion", "routes/api/medicion.ts"),
  route("api/salud", "routes/api/salud.ts"),
  route("dev/ui", "routes/dev/ui.tsx"),
] satisfies RouteConfig;
