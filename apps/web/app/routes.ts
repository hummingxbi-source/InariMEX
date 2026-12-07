import { index, type RouteConfig, route } from "@react-router/dev/routes";

// Mapa de rutas de toda la app. Cada parte agrega aquí las suyas (ver CONTRIBUTING.md).
export default [
  index("routes/inicio.tsx"),
  route("api/salud", "routes/api/salud.ts"),
] satisfies RouteConfig;
