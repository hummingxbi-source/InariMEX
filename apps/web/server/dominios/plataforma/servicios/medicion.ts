import { z } from "zod";
import { enmascararTexto } from "../../../nucleo/registro";
import type { Medicion } from "../repositorios/medicion";

const esquema = z.object({
  ruta: z.string().regex(/^[\w()/.-]{1,80}$/),
  medidas: z
    .array(z.object({ que: z.enum(["LCP", "INP", "CLS"]), valor: z.number().min(0).max(1e6) }))
    .max(3)
    .default([]),
  error: z
    .object({
      texto: z.string().trim().min(1).max(2000),
      donde: z
        .string()
        .regex(/^\/assets\/[\w.-]{1,90}:\d{1,7}:\d{1,7}$/)
        .nullable(),
    })
    .nullable()
    .default(null),
});

/**
 * Lo que manda el navegador, ya revisado, o null si no sirve. Es público: cualquiera puede mandar
 * datos falsos. El texto del error pasa por el mismo filtro que los registros (D-118).
 */
export function leerMedicion(cuerpo: string): Medicion | null {
  let datos: unknown;
  try {
    datos = JSON.parse(cuerpo);
  } catch {
    return null;
  }
  const leido = esquema.safeParse(datos);
  if (!leido.success) return null;
  const { ruta, medidas, error } = leido.data;
  if (medidas.length === 0 && !error) return null;
  return {
    ruta,
    medidas,
    error: error && { ...error, texto: enmascararTexto(error.texto).slice(0, 300) },
  };
}
