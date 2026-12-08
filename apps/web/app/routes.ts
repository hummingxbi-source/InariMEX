import { index, type RouteConfig, route } from "@react-router/dev/routes";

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

  route("api/salud", "routes/api/salud.ts"),
  route("dev/ui", "routes/dev/ui.tsx"),
] satisfies RouteConfig;
