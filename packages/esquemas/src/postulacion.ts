import { z } from "zod";

// RF-33 · Lo que el candidato manda al postularse (Parte A).

/** El nombre del campo de una pregunta de la empresa en el formulario. */
export const campoDeRespuesta = (preguntaId: string) => `respuesta-${preguntaId}`;

/**
 * RN-15: hay que contestar todas, con Sí o No. Las preguntas salen de la base, no del formulario:
 * un campo de otra pregunta se ignora.
 */
export function esquemaRespuestasDescarte(preguntaIds: string[]) {
  const respuesta = z.enum(["si", "no"], { error: "Contesta Sí o No" });
  return z
    .object(Object.fromEntries(preguntaIds.map((id) => [campoDeRespuesta(id), respuesta])))
    .transform((datos) =>
      preguntaIds.map((id) => ({
        preguntaId: id,
        respuesta: datos[campoDeRespuesta(id)] === "si",
      })),
    );
}

export type RespuestaDescarte = { preguntaId: string; respuesta: boolean };
