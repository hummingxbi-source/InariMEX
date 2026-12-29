import type { FiltrosVacantes, Sector, Turno } from "@inarimex/esquemas";
import { z } from "zod";
import type {
  ConsultaDeVacantes,
  Cursor,
  RepositorioVacantesDelCandidato,
  ResumenDeVacantes,
  VacanteDeLista,
} from "../repositorios/vacantes";
import type { Cv } from "../tipos";
import { MINIMO_PARA_TI, MUY_BIEN } from "./coincidencia";
import { calcularProgreso } from "./cv";

// RF-30 y RF-31 · Vacantes para ti, buscar y filtrar. La base filtra, ordena y cuenta todas las
// publicadas y entrega páginas (D-181); aquí se decide qué pedirle.
// La distancia (5, 10, 20, 40 km) espera el catálogo de municipios con coordenadas de C.

export const POR_PAGINA = 20;
/** La que más le queda y cinco más (D-036). La lista completa vive en la pestaña Vacantes. */
export const EN_EL_INICIO = 6;

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** ¿La persona pidió algo más que "Vacantes para ti"? "Otras" no cuenta: no es una búsqueda. */
export function hayFiltros(f: FiltrosVacantes): boolean {
  return Boolean(f.q || f.sector || f.municipio || f.turno || f.contrato || f.sueldo || f.semana);
}

/** El sector en el que se busca: el que eligió, o el suyo si no eligió ninguno. */
export function sectorDeBusqueda(cv: Pick<Cv, "sector">, f: FiltrosVacantes) {
  return f.sector ?? cv.sector;
}

/** El cursor viaja en la dirección de la página siguiente. */
export const escribirCursor = (v: Cursor) => `${v.porcentaje ?? "x"}_${v.publicadaEn}_${v.id}`;

const esquemaCursor = z
  .string()
  .max(120)
  .transform((t) => t.split("_"))
  .pipe(
    z.tuple([
      z.union([
        z.literal("x").transform(() => null),
        z
          .string()
          .regex(/^\d{1,3}$/)
          .transform(Number),
      ]),
      z.iso.datetime({ offset: true }),
      z.uuid(),
    ]),
  )
  .transform(([porcentaje, publicadaEn, id]): Cursor => ({ porcentaje, publicadaEn, id }));

/** Lo que no sirve se ignora: se enseña la primera página. */
export function leerCursor(texto: string | null): Cursor | null {
  return texto === null ? null : (esquemaCursor.safeParse(texto).data ?? null);
}

/**
 * Qué enseña la pestaña Vacantes (D-131):
 * - `busqueda`: buscó o filtró. Pidió algo concreto, así que no hay mínimo.
 * - `sector`: con el CV a medias el porcentaje todavía no dice nada: todas las de su sector.
 * - `para_ti`: las de 40 % o más. `hayOtras` dice si quedaron más detrás de "Ver otras vacantes".
 * - `otras`: las de su sector con menos de 40 % y luego las de otros sectores.
 */
export type ListaDeVacantes = {
  modo: "busqueda" | "sector" | "para_ti" | "otras";
  vacantes: VacanteDeLista[];
  /** Cuántas hay en todas las páginas. */
  total: number;
  /** Para pedir las que siguen, o null si ya no hay más. */
  siguiente: string | null;
  hayOtras: boolean;
  /** Municipios con vacantes, para el filtro (hoy el municipio es texto libre, D-004). */
  municipios: string[];
};

const enOrden = (textos: string[]) => [...textos].sort((a, b) => a.localeCompare(b, "es"));

/**
 * Atajos de búsqueda con lo que dice su CV: su municipio y su primer turno. Solo los que sí dan
 * resultados, para no llevarla a una lista vacía.
 */
export function atajosDeBusqueda(
  cv: Pick<Cv, "municipio" | "turnos">,
  resumen: Pick<ResumenDeVacantes, "municipiosDeTuSector" | "turnosDeTuSector">,
): { municipio: string | null; turno: Turno | null } {
  const suyo = cv.municipio ? normalizar(cv.municipio) : null;
  return {
    municipio: resumen.municipiosDeTuSector.find((m) => normalizar(m) === suyo) ?? null,
    turno: cv.turnos.find((t) => resumen.turnosDeTuSector.includes(t)) ?? null,
  };
}

export function crearServicioBusqueda({ repo }: { repo: RepositorioVacantesDelCandidato }) {
  const resumen = () => repo.resumen(MINIMO_PARA_TI, MUY_BIEN);

  /** Una página. Pide una de más para saber si hay otra. */
  async function pagina(consulta: ConsultaDeVacantes) {
    const { vacantes, total } = await repo.buscar({ ...consulta, limite: POR_PAGINA + 1 });
    const estas = vacantes.slice(0, POR_PAGINA);
    const ultima = estas.at(-1);
    const hayMas = vacantes.length > POR_PAGINA;
    return {
      vacantes: estas,
      total,
      siguiente: hayMas && ultima ? escribirCursor(ultima) : null,
    };
  }

  /** Las de un sector. Sin sector en el CV no hay nada que enseñar todavía. */
  const deSector = (sector: Sector | null, consulta: ConsultaDeVacantes) =>
    sector ? pagina({ ...consulta, sector }) : { vacantes: [], total: 0, siguiente: null };

  return {
    resumen,

    async lista(cv: Cv, f: FiltrosVacantes, despues: Cursor | null): Promise<ListaDeVacantes> {
      if (hayFiltros(f)) {
        const sector = sectorDeBusqueda(cv, f);
        const consulta: ConsultaDeVacantes = {
          texto: f.q,
          municipio: f.municipio,
          turno: f.turno,
          contrato: f.contrato,
          sueldo: f.sueldo,
          semana: f.semana,
          despues,
        };
        const [r, encontradas] = await Promise.all([
          resumen(),
          sector === "todos" ? pagina(consulta) : deSector(sector, consulta),
        ]);
        return {
          modo: "busqueda",
          ...encontradas,
          hayOtras: false,
          municipios: enOrden(r.municipios),
        };
      }
      if (!calcularProgreso(cv).completo) {
        const [r, suyas] = await Promise.all([resumen(), deSector(cv.sector, { despues })]);
        return { modo: "sector", ...suyas, hayOtras: false, municipios: enOrden(r.municipios) };
      }
      const [r, encontradas] = await Promise.all([
        resumen(),
        pagina(f.otras ? { menosDe: MINIMO_PARA_TI, despues } : { desde: MINIMO_PARA_TI, despues }),
      ]);
      return {
        modo: f.otras ? "otras" : "para_ti",
        ...encontradas,
        hayOtras: r.publicadas > r.paraTi,
        municipios: enOrden(r.municipios),
      };
    },

    /**
     * Lo que recomienda el Inicio (RF-30, D-036). Con el CV listo: de 40 % para arriba y sin las que ya
     * se postuló; la que retiró tampoco, aunque pueda volver (RN-17, D-130). Con el CV a medias: las de
     * su sector.
     */
    async paraInicio(cv: Cv): Promise<{ vacantes: VacanteDeLista[]; total: number }> {
      if (!calcularProgreso(cv).completo) {
        if (!cv.sector) return { vacantes: [], total: 0 };
        return repo.buscar({ sector: cv.sector, limite: EN_EL_INICIO });
      }
      return repo.buscar({ desde: MINIMO_PARA_TI, sinPostular: true, limite: EN_EL_INICIO });
    },

    /** Esas vacantes, si todavía las puede ver. Las que cerraron o están en pausa no salen. */
    async porId(ids: string[]): Promise<Map<string, VacanteDeLista>> {
      if (ids.length === 0) return new Map();
      const { vacantes } = await repo.buscar({ ids, limite: 500 });
      return new Map(vacantes.map((v) => [v.id, v]));
    },
  };
}
