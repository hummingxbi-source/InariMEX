import type { z } from "zod";
import { EntradaInvalida } from "./errores";

/** Valida la entrada con su esquema Zod. Si falla, lanza EntradaInvalida con un mensaje por campo. */
export function validar<E extends z.ZodType>(esquema: E, entrada: unknown): z.output<E> {
  const resultado = esquema.safeParse(entrada);
  if (resultado.success) return resultado.data;

  const campos: Record<string, string> = {};
  for (const problema of resultado.error.issues) {
    const campo = problema.path.join(".") || "formulario";
    campos[campo] ??= problema.message;
  }
  throw new EntradaInvalida(campos);
}

/** Convierte un FormData en objeto plano (los campos repetidos se quedan con el último valor). */
export function datosDeFormulario(formulario: FormData): Record<string, string> {
  const datos: Record<string, string> = {};
  for (const [clave, valor] of formulario) {
    if (typeof valor === "string") datos[clave] = valor;
  }
  return datos;
}
