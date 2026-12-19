import { z } from "zod";

/** Correo normalizado: sin espacios y en minúsculas. */
export const correo = z
  .string({ error: "Escribe tu correo" })
  .trim()
  .toLowerCase()
  .min(1, "Escribe tu correo")
  .max(254, "Ese correo es demasiado largo")
  .pipe(z.email({ error: "Escribe un correo válido, por ejemplo nombre@correo.com" }));

/** Contraseña nueva: 10 caracteres o más (ARQUITECTURA 9.1). */
export const contrasenaNueva = z
  .string({ error: "Escribe tu contraseña nueva" })
  .min(10, "Usa al menos 10 caracteres")
  .max(200, "Usa 200 caracteres o menos");

/** Casilla de un formulario HTML: llega "on" si está marcada y no llega si no. */
export const casilla = z
  .union([z.literal("on"), z.literal("true"), z.boolean()])
  .optional()
  .transform((valor) => valor === "on" || valor === "true" || valor === true);
