import type {
  CamposRestaurantes,
  CamposSector,
  Contrato,
  Grado,
  Jornada,
  Prestacion,
  Sector,
  Turno,
} from "@inarimex/esquemas";
import {
  detallesSector,
  jornadaConHoras,
  NOMBRE_CONTRATO,
  NOMBRE_EXPERIENCIA,
  NOMBRE_GRADO,
  NOMBRE_PRESTACION,
  NOMBRE_TURNO,
} from "../vacantes/textos";

// RF-32 · La ficha del detalle de una vacante: todo lo que publicó la empresa, ya en texto (D-135).

export type Renglon = { etiqueta: string; valor: string; detalle: string | null };

export type DatosDeFicha = {
  sector: Sector;
  area: string | null;
  plazas: number;
  jornada: Jornada;
  horasSemana: number | null;
  camposSector: CamposSector | null;
  turno: Turno | null;
  horario: string | null;
  contrato: Contrato | null;
  prestaciones: Prestacion[];
  municipio: string | null;
  escolaridadMin: Grado | null;
  experienciaMinMeses: number;
};

const deRestaurantes = (v: DatosDeFicha) =>
  v.sector === "restaurantes" ? (v.camposSector as CamposRestaurantes | null) : null;

/** "$12,000 al mes + propinas" (VACANTES-POR-SECTOR 3). */
export const recibePropinas = (v: DatosDeFicha) => deRestaurantes(v)?.propinas === true;

/** Los renglones de la ficha, en orden. Lo que la empresa no llenó no sale. */
export function renglonesDeVacante(v: DatosDeFicha, domicilio: string | null): Renglon[] {
  const restaurante = deRestaurantes(v);
  const partido = restaurante?.turnoPartido ? "Turno partido, con descanso en medio" : null;
  // El turno partido va junto al turno, no como otro renglón con el mismo nombre.
  const campos = restaurante ? { ...restaurante, turnoPartido: false } : v.camposSector;
  const experiencia = NOMBRE_EXPERIENCIA[v.experienciaMinMeses] ?? null;
  const escolaridad = v.escolaridadMin && NOMBRE_GRADO[v.escolaridadMin];

  const renglones: { etiqueta: string; valor: string | null; detalle?: string | null }[] = [
    { etiqueta: "Área", valor: v.area },
    { etiqueta: "Jornada", valor: jornadaConHoras(v.jornada, v.horasSemana) },
    {
      etiqueta: "Turno",
      valor: v.turno && NOMBRE_TURNO[v.turno],
      detalle: [v.horario, partido].filter(Boolean).join(". "),
    },
    { etiqueta: "Lugar", valor: v.municipio, detalle: domicilio },
    ...detallesSector(v.sector, campos),
    {
      etiqueta: "Contrato",
      valor: v.contrato && NOMBRE_CONTRATO[v.contrato],
      detalle: v.prestaciones.map((p) => NOMBRE_PRESTACION[p]).join(", "),
    },
    {
      etiqueta: "Piden",
      valor: escolaridad ?? experiencia,
      detalle: escolaridad ? experiencia : null,
    },
    { etiqueta: "Plazas", valor: v.plazas > 1 ? String(v.plazas) : null },
  ];
  return renglones.flatMap(({ etiqueta, valor, detalle }) =>
    valor ? [{ etiqueta, valor, detalle: detalle || null }] : [],
  );
}
