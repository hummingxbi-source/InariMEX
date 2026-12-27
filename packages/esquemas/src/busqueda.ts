import { z } from "zod";
import { SECTORES, TURNOS } from "./candidato";
import { CONTRATOS } from "./empresa";

// RF-31 · Buscar y filtrar vacantes (Parte A). Los filtros viven en la URL para poder compartir
// la búsqueda, así que cualquiera puede escribir lo que sea: un valor que no sirve se ignora
// (queda en null) en vez de mostrar un error.

const textoDeBusqueda = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v ? v : null))
    .nullable()
    .catch(null)
    .default(null);

const opcion = <T extends readonly [string, ...string[]]>(valores: T) =>
  z.enum(valores).nullable().catch(null).default(null);

export const SUELDOS_DE_BUSQUEDA = [8000, 10000, 12000, 15000, 20000] as const;

export const esquemaFiltrosVacantes = z.object({
  q: textoDeBusqueda(80),
  /** Sin valor, se busca en el sector del candidato; "todos" abre los tres. */
  sector: z
    .enum([...SECTORES, "todos"])
    .nullable()
    .catch(null)
    .default(null),
  municipio: textoDeBusqueda(80),
  turno: opcion(TURNOS),
  contrato: opcion(CONTRATOS),
  /** "Que pague al menos": se queda con las vacantes cuyo sueldo máximo llega a esta cantidad. */
  sueldo: z.coerce
    .number()
    .int()
    .refine((n) => (SUELDOS_DE_BUSQUEDA as readonly number[]).includes(n))
    .nullable()
    .catch(null)
    .default(null),
  semana: z
    .literal("1")
    .transform(() => true)
    .catch(false)
    .default(false),
  /** "Ver otras vacantes": las que quedan debajo del mínimo de "Vacantes para ti" (D-131). */
  otras: z
    .literal("1")
    .transform(() => true)
    .catch(false)
    .default(false),
});

export type FiltrosVacantes = z.output<typeof esquemaFiltrosVacantes>;

/** RF-37 · El corazón: guardar o quitar una vacante. */
export const esquemaGuardarVacante = z.object({
  vacanteId: z.uuid({ error: "No encontramos esa vacante" }),
  intento: z.enum(["guardar", "quitar"], { error: "No reconocemos ese cambio" }),
});
