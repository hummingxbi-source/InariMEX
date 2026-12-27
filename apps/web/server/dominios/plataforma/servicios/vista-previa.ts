import type {
  ConteoPublico,
  RepositorioVistaPrevia,
  VacantePublica,
} from "../repositorios/vista-previa";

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

/** De cuántas se escoge la muestra. No afecta los números. */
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

export function armarVistaPrevia(
  conteo: ConteoPublico[],
  vacantes: VacantePublica[],
  b: Busqueda,
): VistaPrevia {
  const deSector = conteo.filter((c) => c.sector === b.sector);
  const enTuMunicipio = b.municipio
    ? deSector.filter((c) => normalizar(c.municipio) === normalizar(b.municipio))
    : [];
  const muestra = vacantes
    .map((v, i) => ({ v, i, p: puntos(v, b) }))
    .sort((x, y) => y.p - x.p || x.i - y.i)
    .slice(0, 3)
    .map(({ v }) => v);
  return { total: sumar(deSector), enTuMunicipio: sumar(enTuMunicipio), muestra };
}

const sumar = (conteo: ConteoPublico[]) => conteo.reduce((suma, c) => suma + c.total, 0);

/** Municipios con vacantes publicadas, para sugerirlos al escribir (sin repetir, en orden). */
export function municipiosDe(conteo: ConteoPublico[]): string[] {
  const vistos = new Map<string, string>();
  for (const c of conteo) {
    const clave = normalizar(c.municipio);
    if (clave && !vistos.has(clave)) vistos.set(clave, c.municipio.trim());
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
}

/** Cuántas vacantes publicadas hay de cada sector (para enseñarlo al elegir). */
export function contarPorSector(conteo: ConteoPublico[]): Record<string, number> {
  const total: Record<string, number> = {};
  for (const c of conteo) total[c.sector] = (total[c.sector] ?? 0) + c.total;
  return total;
}

export function crearServicioVistaPrevia(deps: {
  repo: RepositorioVistaPrevia;
  limitar: (clave: string) => Promise<void>;
}) {
  /** La muestra sale de las más nuevas del sector; el número, del conteo de todas (D-149). */
  async function resultadoDe(conteo: ConteoPublico[], busqueda: Busqueda) {
    // Como están escritos en las vacantes: la persona pudo escribirlo sin acentos.
    const municipios = conteo
      .map((c) => c.municipio)
      .filter((m) => busqueda.municipio && normalizar(m) === normalizar(busqueda.municipio));
    const vacantes = await deps.repo.publicadas(LIMITE, busqueda.sector, [...new Set(municipios)]);
    return armarVistaPrevia(conteo, vacantes, busqueda);
  }

  return {
    async consultar(busqueda: Busqueda | null, ip: string | null) {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      const conteo = await deps.repo.conteo();
      return {
        municipios: municipiosDe(conteo),
        porSector: contarPorSector(conteo),
        resultado: busqueda ? await resultadoDe(conteo, busqueda) : null,
      };
    },
  };
}
