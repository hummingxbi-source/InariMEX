import type { RepositorioVistaPrevia, VacantePublica } from "../repositorios/vista-previa";

/**
 * "Vacantes cerca de ti" antes de crear cuenta (estilo Duolingo: primero ves el valor,
 * después te registras). Cuenta las vacantes reales de tu sector y enseña hasta 3.
 * Los números son reales: nunca se inventan ni se redondean hacia arriba.
 */
export type Busqueda = { sector: string; puesto: string; municipio: string };

export type VistaPrevia = {
  /** Vacantes publicadas de tu sector en CDMX y Edomex. */
  total: number;
  /** De esas, cuántas están en tu municipio. */
  enTuMunicipio: number;
  /** Hasta 3, primero las de tu municipio y las que se parecen a tu puesto. */
  muestra: VacantePublica[];
};

const LIMITE = 100;

/** "Enfermería" y "enfermeria", "TOLUCA" y "Toluca" cuentan igual. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function palabras(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-z0-9ñ]+/)
    .filter((p) => p.length >= 4);
}

/** Puntos para ordenar la muestra: mismo municipio pesa más que parecido de puesto. */
function puntos(v: VacantePublica, b: Busqueda): number {
  const mismoMunicipio = b.municipio && normalizar(v.municipio) === normalizar(b.municipio) ? 2 : 0;
  const titulo = normalizar(v.titulo);
  const parecido = palabras(b.puesto).some((p) => titulo.includes(p.slice(0, 6))) ? 1 : 0;
  return mismoMunicipio + parecido;
}

export function armarVistaPrevia(vacantes: VacantePublica[], b: Busqueda): VistaPrevia {
  const deSector = vacantes.filter((v) => v.sector === b.sector);
  const enTuMunicipio = b.municipio
    ? deSector.filter((v) => normalizar(v.municipio) === normalizar(b.municipio)).length
    : 0;
  const muestra = deSector
    .map((v, i) => ({ v, i, p: puntos(v, b) }))
    .sort((x, y) => y.p - x.p || x.i - y.i)
    .slice(0, 3)
    .map(({ v }) => v);
  return { total: deSector.length, enTuMunicipio, muestra };
}

/** Municipios con vacantes publicadas, para sugerirlos al escribir (sin repetir, en orden). */
export function municipiosDe(vacantes: VacantePublica[]): string[] {
  const vistos = new Map<string, string>();
  for (const v of vacantes) {
    const clave = normalizar(v.municipio);
    if (clave && !vistos.has(clave)) vistos.set(clave, v.municipio.trim());
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
}

/** Cuántas vacantes publicadas hay de cada sector (para enseñarlo al elegir). */
export function contarPorSector(vacantes: VacantePublica[]): Record<string, number> {
  const conteo: Record<string, number> = {};
  for (const v of vacantes) conteo[v.sector] = (conteo[v.sector] ?? 0) + 1;
  return conteo;
}

export function crearServicioVistaPrevia(deps: {
  repo: RepositorioVistaPrevia;
  limitar: (clave: string) => Promise<void>;
}) {
  return {
    async consultar(busqueda: Busqueda | null, ip: string | null) {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      const vacantes = await deps.repo.publicadas(LIMITE);
      return {
        municipios: municipiosDe(vacantes),
        porSector: contarPorSector(vacantes),
        resultado: busqueda ? armarVistaPrevia(vacantes, busqueda) : null,
      };
    },
  };
}
