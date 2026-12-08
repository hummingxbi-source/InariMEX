import { index, prefix, type RouteConfig, route } from "@react-router/dev/routes";

// Mapa de rutas de toda la app. Cada parte agrega aquí las suyas (ver CONTRIBUTING.md).
export default [
  index("routes/inicio.tsx"),

  // Parte C · acceso
  route("registro", "routes/(publico)/registro.tsx"),
  route("confirmar", "routes/(publico)/confirmar.tsx"),
  route("entrar", "routes/(publico)/entrar.tsx"),
  route("recuperar", "routes/(publico)/recuperar.tsx"),
  route("restablecer", "routes/(publico)/restablecer.tsx"),
  route("salir", "routes/(publico)/salir.ts"),

  // Parte A · candidato
  ...prefix("candidato", [
    index("routes/candidato/inicio.tsx"),
    route("cv", "routes/candidato/mi-cv.tsx"),
    route("cv/listo", "routes/candidato/cv-listo.tsx"),
    route("vacantes", "routes/candidato/proximamente.tsx", { id: "candidato-vacantes" }),
    route("postulaciones", "routes/candidato/proximamente.tsx", { id: "candidato-postulaciones" }),
    route("cv/datos", "routes/candidato/cv-datos.tsx"),
    route("cv/experiencia", "routes/candidato/cv-experiencia.tsx"),
    route("cv/formacion", "routes/candidato/cv-formacion.tsx"),
    route("cv/puesto", "routes/candidato/cv-puesto.tsx"),
    route("cv/diseno", "routes/candidato/cv-diseno.tsx"),
    route("cv/foto", "routes/candidato/cv-foto.ts"),
  ]),

  route("api/salud", "routes/api/salud.ts"),
  route("dev/ui", "routes/dev/ui.tsx"),
] satisfies RouteConfig;
