import type { Contrato, FiltrosVacantes, PesosCoincidencia, Sector } from "@inarimex/esquemas";
import type { Cv } from "../tipos";
import {
  type Coincidencia,
  calcularCoincidencia,
  separarPorMinimo,
  type VacanteComparable,
} from "./coincidencia";
import { calcularProgreso } from "./cv";

// RF-31 · Buscar y filtrar vacantes (Parte A).
// MIENTRAS TANTO (D-025): se filtra en el Worker sobre las 100 publicadas más nuevas que entrega
// B. Cuando haya más vacantes, los filtros pasan a la consulta de B sin cambiar esta firma.
// La distancia (5, 10, 20, 40 km) espera el catálogo de municipios con coordenadas de C.

export type VacanteBuscable = VacanteComparable & {
  titulo: string;
  empresaNombre: string;
  area: string | null;
  descripcion: string | null;
  contrato: Contrato | null;
  publicadaEn: string | null;
};

export type Resultado<V> = V & { coincidencia: Coincidencia | null };

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** ¿La persona pidió algo más que "Vacantes para ti"? "Otras" no cuenta: no es una búsqueda. */
export function hayFiltros(f: FiltrosVacantes): boolean {
  return Boolean(f.q || f.sector || f.municipio || f.turno || f.contrato || f.sueldo || f.semana);
}

/** El sector en el que se busca: el que eligió, o el suyo si no eligió ninguno. */
export function sectorDeBusqueda(cv: Cv, f: FiltrosVacantes): Sector | "todos" | null {
  return f.sector ?? cv.sector;
}

function cumpleTexto(v: VacanteBuscable, q: string): boolean {
  const pajar = normalizar(
    [v.titulo, v.empresaNombre, v.area, v.descripcion, v.municipio, ...v.habilidades]
      .filter(Boolean)
      .join(" "),
  );
  return normalizar(q)
    .split(/\s+/)
    .every((palabra) => pajar.includes(palabra));
}

function cumpleFiltros(v: VacanteBuscable, f: FiltrosVacantes, sector: string | null, hoy: Date) {
  if (sector !== "todos" && v.sector !== sector) return false;
  if (f.q && !cumpleTexto(v, f.q)) return false;
  if (f.municipio && normalizar(v.municipio ?? "") !== normalizar(f.municipio)) return false;
  if (f.turno && v.turno !== f.turno) return false;
  if (f.contrato && v.contrato !== f.contrato) return false;
  if (f.sueldo) {
    const tope = v.sueldoMax ?? v.sueldoMin;
    if (tope === null || tope < f.sueldo) return false;
  }
  if (f.semana) {
    if (!v.publicadaEn) return false;
    if (hoy.getTime() - new Date(v.publicadaEn).getTime() >= SIETE_DIAS) return false;
  }
  return true;
}

/**
 * Filtra y ordena. Primero las de su sector por coincidencia; las de otros sectores (si buscó en
 * "todos") van después, de la más nueva a la más vieja y sin porcentaje, porque no le quedan.
 */
export function buscarVacantes<V extends VacanteBuscable>(
  cv: Cv,
  vacantes: V[],
  filtros: FiltrosVacantes,
  pesos: PesosCoincidencia,
  hoy = new Date(),
): Array<Resultado<V>> {
  const sector = sectorDeBusqueda(cv, filtros);
  const fecha = (v: V) => (v.publicadaEn ? new Date(v.publicadaEn).getTime() : 0);
  return vacantes
    .filter((v) => cumpleFiltros(v, filtros, sector, hoy))
    .map((v) => ({ ...v, coincidencia: calcularCoincidencia(cv, v, pesos, hoy) }))
    .sort((a, b) => {
      const pa = a.coincidencia?.porcentaje ?? -1;
      const pb = b.coincidencia?.porcentaje ?? -1;
      return pb - pa || fecha(b) - fecha(a);
    });
}

/**
 * Qué enseña la pestaña Vacantes (D-131):
 * - `busqueda`: buscó o filtró. Pidió algo concreto, así que no hay mínimo.
 * - `sector`: con el CV a medias el porcentaje todavía no dice nada: todas las de su sector.
 * - `para_ti`: las de 40 % o más. `hayOtras` dice si quedaron más detrás de "Ver otras vacantes".
 * - `otras`: las de su sector con menos de 40 % y luego las de otros sectores.
 */
export type ListaDeVacantes<V> = {
  modo: "busqueda" | "sector" | "para_ti" | "otras";
  vacantes: Array<Resultado<V>>;
  hayOtras: boolean;
};

export function listarVacantes<V extends VacanteBuscable>(
  cv: Cv,
  vacantes: V[],
  filtros: FiltrosVacantes,
  pesos: PesosCoincidencia,
  hoy = new Date(),
): ListaDeVacantes<V> {
  const buscar = (f: FiltrosVacantes) => buscarVacantes(cv, vacantes, f, pesos, hoy);
  if (hayFiltros(filtros)) {
    return { modo: "busqueda", vacantes: buscar(filtros), hayOtras: false };
  }
  if (!calcularProgreso(cv).completo) {
    return { modo: "sector", vacantes: buscar(filtros), hayOtras: false };
  }
  const { paraTi, otras } = separarPorMinimo(buscar({ ...filtros, sector: "todos" }));
  return {
    modo: filtros.otras ? "otras" : "para_ti",
    vacantes: filtros.otras ? otras : paraTi,
    hayOtras: otras.length > 0,
  };
}

/** Municipios donde hay vacantes, para el filtro (hoy el municipio es texto libre, D-004). */
export function municipiosConVacantes(vacantes: VacanteBuscable[]): string[] {
  const vistos = new Map<string, string>();
  for (const v of vacantes) {
    if (v.municipio && !vistos.has(normalizar(v.municipio)))
      vistos.set(normalizar(v.municipio), v.municipio.trim());
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
}
