/**
 * Qué guarda el service worker en el dispositivo. Vive aparte de sw.ts para probarlo.
 *
 * Regla de seguridad: nunca se guarda HTML ni respuestas de datos. Las pantallas pueden traer
 * datos personales y un celular se comparte; si alguien cierra sesión, no debe quedar nada.
 * Solo se guardan archivos públicos de la versión (JS, CSS, fuentes, íconos) y la página
 * estática "sin conexión".
 */
export const ARCHIVOS_DE_LA_VERSION = [
  "assets/**/*.{js,css}",
  // Solo el alfabeto latino de DM Sans; los demás subconjuntos se bajan si alguna vez se usan.
  "assets/dm-sans-latin-{400,500,600}-normal-*.woff2",
  "iconos/*.{png,svg}",
  "sin-conexion.{html,css}",
];

/** Peticiones que el service worker atiende: solo navegaciones GET del mismo origen. */
export function esNavegacion(
  peticion: { mode: string; method: string; url: string },
  origen: string,
) {
  return (
    peticion.mode === "navigate" &&
    peticion.method === "GET" &&
    new URL(peticion.url).origin === origen
  );
}
