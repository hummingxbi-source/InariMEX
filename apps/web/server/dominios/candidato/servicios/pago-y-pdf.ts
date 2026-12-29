import type { GeneradorPdf, Pagos } from "./pago-y-pdf-tipos";
import { crearPdfSimulado } from "./pdf-simulado";

// Lo que la descarga del CV necesita de los servicios de pagos y de PDF, que son de C y todavía no
// existen (ARQUITECTURA 4 y 7, D-186). En local, un simulador hace de los dos. En staging y producción
// da null y la app dice "muy pronto". Cuando C los conecte, se cambian estas dos funciones y nada más.

export const RUTA_PAGO_DE_PRUEBA = "/candidato/cv/pago-de-prueba";

export const esLocal = (env: object) => (env as { AMBIENTE?: string }).AMBIENTE === "local";

/** `null` si este ambiente todavía no puede cobrar. */
export function crearPagos(env: object): Pagos | null {
  if (!esLocal(env)) return null;
  return {
    crearCheckout: async ({ compraId }) => ({ url: `${RUTA_PAGO_DE_PRUEBA}/${compraId}` }),
  };
}

/** `null` si este ambiente todavía no puede hacer el PDF. */
export function crearGeneradorPdf(env: object): GeneradorPdf | null {
  return esLocal(env) ? crearPdfSimulado() : null;
}
