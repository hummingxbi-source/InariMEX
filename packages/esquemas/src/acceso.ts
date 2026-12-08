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

/** Casilla que hay que marcar para seguir. */
const obligatoria = (mensaje: string) => casilla.refine((marcada) => marcada, mensaje);

/** RF-01 y RF-02: lo común a candidatos y empresas. Los datos propios de cada rol van aparte (A y B). */
export const esquemaRegistro = z.object({
  rol: z.enum(["candidato", "empresa"], { error: "Elige si buscas empleo o personal" }),
  nombre: z
    .string({ error: "Escribe tu nombre" })
    .trim()
    .min(1, "Escribe tu nombre")
    .max(120, "Usa 120 caracteres o menos"),
  correo,
  contrasena: contrasenaNueva,
  aceptaLegales: obligatoria("Para crear tu cuenta acepta el Aviso de privacidad y los Términos"),
  mayorDeEdad: obligatoria("Necesitas ser mayor de 18 años para crear una cuenta"),
  tokenHumano,
});

export const esquemaConfirmar = z.object({
  tokenHash: z.string({ error: "El enlace no es válido" }).min(10).max(500),
});

export type DatosEntrar = z.infer<typeof esquemaEntrar>;
export type DatosRecuperar = z.infer<typeof esquemaRecuperar>;
export type DatosRestablecer = z.infer<typeof esquemaRestablecer>;
export type DatosRegistro = z.infer<typeof esquemaRegistro>;
export type DatosConfirmar = z.infer<typeof esquemaConfirmar>;
