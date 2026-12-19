import type { z } from "zod";

export type Valores = Record<string, unknown>;

/** Los valores de un formulario como los espera el esquema. `listas`: campos que aceptan varios. */
export function leerFormulario(datos: FormData, listas: readonly string[] = []): Valores {
  const valores: Valores = {};
  for (const [clave, valor] of datos) {
    if (typeof valor === "string" && !listas.includes(clave)) valores[clave] = valor;
  }
  for (const clave of listas) valores[clave] = datos.getAll(clave);
  return valores;
}

/** Un mensaje por campo (el primero), con las mismas reglas que usa el servidor. */
export function erroresDe(esquema: z.ZodType, valores: Valores): Record<string, string> {
  const r = esquema.safeParse(valores);
  const errores: Record<string, string> = {};
  if (r.success) return errores;
  for (const problema of r.error.issues) {
    const campo = String(problema.path[0] ?? "formulario");
    errores[campo] ??= problema.message;
  }
  return errores;
}
