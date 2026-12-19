import { esquemaIdRenglon, esquemaSinExperiencia } from "@inarimex/esquemas";
import { z } from "zod";
import type { ServicioCv, TipoRenglon } from "../../../server/dominios/candidato";
import { datosDeFormulario, EntradaInvalida, validar } from "../../../server/nucleo";

/** Qué quiere hacer el formulario en las pantallas con listas (experiencia, formación). */
const esquemaIntencion = z.object({
  intencion: z.enum(["agregar", "borrar", "sin_experiencia"], { error: "Acción desconocida" }),
  tipo: z.enum(["experiencias", "formaciones", "certificaciones"]).optional(),
});

/**
 * Lee el formulario y decide la acción. El id del candidato llega ya autorizado desde la sesión;
 * el id del renglón sí viene del navegador, pero el servicio y RLS verifican que sea suyo.
 */
export async function procesarRenglon(
  formulario: FormData,
  candidatoId: string,
  servicio: ServicioCv,
  agregar: (datos: Record<string, string>, tipo: TipoRenglon | undefined) => Promise<void>,
  permitidos: TipoRenglon[],
) {
  const datos = datosDeFormulario(formulario);
  const { intencion, tipo } = validar(esquemaIntencion, datos);

  if (tipo && !permitidos.includes(tipo)) throw new EntradaInvalida();

  if (intencion === "borrar") {
    if (!tipo) throw new EntradaInvalida();
    const { id } = validar(esquemaIdRenglon, datos);
    await servicio.borrarRenglon(candidatoId, tipo, id);
    return;
  }
  if (intencion === "sin_experiencia") {
    if (!permitidos.includes("experiencias")) throw new EntradaInvalida();
    const { sinExperiencia } = validar(esquemaSinExperiencia, datos);
    await servicio.marcarSinExperiencia(candidatoId, sinExperiencia);
    return;
  }
  await agregar(datos, tipo);
}
