/**
 * Manifiesto de la PWA (RF-90). Lo usa vite.config.ts para generar /manifest.webmanifest.
 *
 * Íconos provisionales: salen del favicon de inarimex.com (la "a" con colita). Se cambian por
 * los del paquete de identidad sin tocar este archivo si conservan nombres y tamaños.
 *
 * Accesos directos (D-100): salen al dejar presionado el ícono. El manifiesto es uno para todos
 * los roles, así que cada uno lleva a una ruta que manda a su inicio a quien no tiene ese rol y a
 * /entrar a quien no tiene sesión. Android enseña solo los primeros tres: el orden importa.
 */
import type { ManifestOptions } from "vite-plugin-pwa";

export const COLOR_TEMA = "#1C3561";
export const COLOR_FONDO = "#F6F1E8";

/** Página que el service worker muestra cuando no hay red. Es estática: no lleva datos. */
export const PAGINA_SIN_CONEXION = "/sin-conexion.html";

/** Los íconos van en una subcarpeta para que el service worker no los guarde: los usa el sistema. */
function accesoDirecto(name: string, url: string, icono: string) {
  const src = `/iconos/accesos/${icono}.png`;
  return {
    name,
    url,
    icons: [{ src, sizes: "192x192", type: "image/png", purpose: "any maskable" }],
  };
}

export const manifiesto = {
  id: "/",
  name: "InariMex",
  short_name: "InariMex",
  description: "Empleo en salud, restaurantes y escuelas en CDMX y Estado de México.",
  lang: "es-MX",
  dir: "ltr",
  start_url: "/",
  scope: "/",
  display: "standalone",
  theme_color: COLOR_TEMA,
  background_color: COLOR_FONDO,
  categories: ["business"],
  icons: [
    { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    {
      src: "/iconos/icono-mascara-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
    { src: "/iconos/icono.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  ],
  shortcuts: [
    accesoDirecto("Vacantes para ti", "/candidato/vacantes", "vacantes"),
    accesoDirecto("Mis postulaciones", "/candidato/postulaciones", "postulaciones"),
    accesoDirecto("Publicar vacante", "/empresa/vacantes/nueva", "publicar"),
    accesoDirecto("Mi CV", "/candidato/cv", "cv"),
  ],
} satisfies Partial<ManifestOptions>;
