import { useSearchParams } from "react-router";

/**
 * "Cambiar" en Revisa y envía (D-101): abre el paso con `?volver=resumen` y, al guardar, regresa
 * al resumen en vez de seguir con los pasos que ya estaban completos (R-21).
 */
export const RESUMEN = "/empresa/verificacion/revisar";

/** La liga de un paso para cambiarlo desde el resumen. */
export const desdeElResumen = (ruta: string) =>
  `${ruta}${ruta.includes("?") ? "&" : "?"}volver=resumen`;

/** En el servidor: ¿el formulario llegó desde el resumen? */
export const vieneDelResumen = (request: Request) =>
  new URL(request.url).searchParams.get("volver") === "resumen";

/** En la pantalla: ¿se abrió desde el resumen? */
export function useDesdeElResumen() {
  const [parametros] = useSearchParams();
  return parametros.get("volver") === "resumen";
}
