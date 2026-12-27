import type { Turno } from "@inarimex/esquemas";
import type { Cv } from "../tipos";
import type { Coincidencia, VacanteComparable } from "./coincidencia";

/**
 * Qué vacantes salen en el Inicio (RF-30, D-036). El Inicio enseña poco y en orden: la que más le
 * queda, unas cuantas más y el acceso a todas. La lista completa vive en la pestaña Vacantes.
 */
export const MAXIMO_EN_LISTA = 5;

type VacanteConCoincidencia = VacanteComparable & { id: string; coincidencia: Coincidencia };

export type SeleccionDeInicio<V> = {
  /** La que más le queda, o null si no hay vacantes. */
  principal: V | null;
  siguientes: V[];
  /** Cuántas hay en total para la persona, sin contar a las que ya se postuló. */
  total: number;
};

/** `vacantes` ya viene ordenada por coincidencia (ordenarParaTi). */
export function elegirParaInicio<V extends VacanteConCoincidencia>(
  vacantes: V[],
  yaPostuladas: ReadonlySet<string>,
): SeleccionDeInicio<V> {
  // Con una postulación activa no hay nada que hacer ahí, y la que retiró ya la descartó: aunque
  // pueda volver (RN-17, D-130), no se le recomienda de nuevo.
  const abiertas = vacantes.filter((v) => !yaPostuladas.has(v.id));
  const [principal = null, ...resto] = abiertas;
  return { principal, siguientes: resto.slice(0, MAXIMO_EN_LISTA), total: abiertas.length };
}

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/**
 * Atajos de búsqueda con lo que dice su CV: su municipio y su primer turno. Solo los que sí dan
 * resultados, para no llevarla a una lista vacía.
 */
export function atajosDeBusqueda(
  cv: Pick<Cv, "municipio" | "turnos">,
  vacantes: VacanteComparable[],
): { municipio: string | null; turno: Turno | null } {
  const suyo = cv.municipio ? normalizar(cv.municipio) : null;
  return {
    municipio:
      vacantes.find((v) => v.municipio && normalizar(v.municipio) === suyo)?.municipio?.trim() ??
      null,
    turno: cv.turnos.find((t) => vacantes.some((v) => v.turno === t)) ?? null,
  };
}
