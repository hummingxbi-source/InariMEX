import { z } from "zod";
import { casilla, contrasenaNueva, correo } from "./comunes";

// Contratos de los formularios de acceso (Parte C). El servidor los valida siempre.

const tokenHumano = z
  .string({ error: "Confirma que eres una persona" })
  .min(1, "Confirma que eres una persona")
  .max(2048);

export const esquemaEntrar = z.object({
  correo,
  contrasena: z
    .string({ error: "Escribe tu contraseña" })
    .min(1, "Escribe tu contraseña")
    .max(200, "Usa 200 caracteres o menos"),
  recordar: casilla,
  tokenHumano,
  siguiente: z.string().max(500).optional(),
});

export const esquemaRecuperar = z.object({ correo, tokenHumano });

export const esquemaRestablecer = z
  .object({
    tokenHash: z.string({ error: "El enlace no es válido" }).min(10).max(500),
    contrasena: contrasenaNueva,
    confirmacion: z.string({ error: "Repite tu contraseña nueva" }),
  })
  .refine((datos) => datos.contrasena === datos.confirmacion, {
    path: ["confirmacion"],
    message: "Las contraseñas no coinciden",
  });

export type DatosEntrar = z.infer<typeof esquemaEntrar>;
export type DatosRecuperar = z.infer<typeof esquemaRecuperar>;
export type DatosRestablecer = z.infer<typeof esquemaRestablecer>;
