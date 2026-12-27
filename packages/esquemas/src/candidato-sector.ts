import { z } from "zod";
import type { Sector } from "./candidato";
import { casilla } from "./comunes";
import { ESQUEMAS_GUARDIA, NIVELES_ESCOLARES } from "./empresa";

// Campos por sector del CV (D-052, D-134; VACANTES-POR-SECTOR). Mismas claves que `campos_sector` de
// la vacante, para poder compararlos; donde la vacante pide un valor, el candidato puede dar varios.
// Todo es opcional. El mismo esquema lee el formulario y lo que ya está guardado en la base.
// La cédula no va aquí: es la que el candidato pone en Formación.

export const AREAS_SALUD = [
  "urgencias",
  "hospitalizacion",
  "quirofano",
  "terapia_intensiva",
  "consulta_externa",
  "laboratorio",
  "farmacia",
  "administrativa",
] as const;
export const AREAS_RESTAURANTES = [
  "cocina",
  "piso",
  "barra",
  "caja",
  "limpieza",
  "reparto",
] as const;

const varias = <const T extends readonly [string, ...string[]]>(valores: T) =>
  z
    .array(z.enum(valores, { error: "Elige una opción de la lista" }))
    .default([])
    .transform((v) => [...new Set(v)]);

export const esquemaCvSalud = z
  .object({ esquemaGuardia: varias(ESQUEMAS_GUARDIA), area: varias(AREAS_SALUD) })
  .transform((d) => ({ guardias: d.esquemaGuardia.length > 0, ...d }));

export const esquemaCvRestaurantes = z.object({
  apertura: casilla,
  cierre: casilla,
  turnoPartido: casilla,
  area: varias(AREAS_RESTAURANTES),
});

export const esquemaCvEscuelas = z.object({
  nivel: varias(NIVELES_ESCOLARES),
  /** Separadas por comas en el formulario; arreglo en la base. */
  materia: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      const vistas = new Map<string, string>();
      for (const cruda of Array.isArray(v) ? v : (v ?? "").split(",")) {
        const limpia = cruda.trim().replace(/\s+/g, " ");
        if (limpia && !vistas.has(limpia.toLowerCase())) vistas.set(limpia.toLowerCase(), limpia);
      }
      return [...vistas.values()];
    })
    .refine((l) => l.length <= 10, "Agrega 10 materias o menos")
    .refine((l) => l.every((m) => m.length <= 80), "Cada una debe tener 80 caracteres o menos"),
  horasLibres: z
    .union([z.string(), z.number()])
    .nullish()
    .transform((v) => (v === undefined || v === null || v === "" ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 72),
      "Escribe las horas a la semana, de 1 a 72",
    ),
});

export type CvSalud = z.output<typeof esquemaCvSalud>;
export type CvRestaurantes = z.output<typeof esquemaCvRestaurantes>;
export type CvEscuelas = z.output<typeof esquemaCvEscuelas>;
export type CamposSectorCv = CvSalud | CvRestaurantes | CvEscuelas;

/** El esquema de campos que le toca al sector del candidato. */
export function camposSectorCvDe(sector: Sector) {
  switch (sector) {
    case "salud":
      return esquemaCvSalud;
    case "restaurantes":
      return esquemaCvRestaurantes;
    default:
      return esquemaCvEscuelas;
  }
}
