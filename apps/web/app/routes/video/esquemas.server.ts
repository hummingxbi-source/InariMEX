import { z } from "zod";

// Aquí y no en @inarimex/esquemas: el navegador no los usa y le pesarían a todas las pantallas (RNF-11).

/** Identificador de un video en Cloudflare Stream. */
export const esquemaUidDeVideo = z.string().regex(/^[a-f0-9]{32}$/);

/** RF-35: pedir a dónde subir el video y, al terminar, avisar que ya se mandó. */
export const esquemaSubirVideo = z.discriminatedUnion("paso", [
  z.object({ paso: z.literal("pedir"), vacanteId: z.uuid() }),
  z.object({ paso: z.literal("confirmar"), uid: esquemaUidDeVideo }),
]);
