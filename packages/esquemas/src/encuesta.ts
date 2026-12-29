import { z } from "zod";

// RF-101 · La encuesta después de la entrevista (Parte A, D-193). Preguntas y respuestas cerradas:
// SEGURIDAD-EMPRESAS, sección 5.

const siONo = z
  .enum(["si", "no"], { error: "Contesta Sí o No" })
  .transform((respuesta) => respuesta === "si");

/** Si la entrevista no se hizo, termina en la primera pregunta y lo demás se ignora. */
export const esquemaEncuesta = z.discriminatedUnion(
  "seHizo",
  [
    z.object({
      seHizo: z.literal("si"),
      comoSeAcordo: siONo,
      comoSeAnuncio: z.enum(["si", "cambio_algo", "no"], { error: "Elige una respuesta" }),
      conRespeto: z.enum(["si", "mas_o_menos", "no"], { error: "Elige una respuesta" }),
      pidieronDinero: siONo,
      seSintioSeguro: siONo,
    }),
    z.object({ seHizo: z.enum(["empresa_no_llego", "no_fui"]) }),
  ],
  { error: "Dinos si se hizo la entrevista" },
);
export type Encuesta = z.output<typeof esquemaEncuesta>;

/** La de los 15 días: "¿Te dieron una respuesta?". */
export const esquemaEncuestaFinal = z.object({ leRespondieron: siONo });
