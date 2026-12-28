import { SECTORES, type Sector } from "@inarimex/esquemas";
import type {
  ConteoPublico,
  RepositorioVistaPrevia,
  VacantePublica,
} from "../repositorios/vista-previa";
import { normalizar } from "./vista-previa";

// RF-94 · Páginas públicas de empleos por sector y municipio, y su mapa para buscadores. Los datos son
// los de "Vacantes cerca de ti" (D-111): lo que ya puede ver cualquiera, sin ids ni dirección.

export type MunicipioConEmpleos = { nombre: string; slug: string; total: number };
export type SectorConEmpleos = { sector: Sector; total: number; municipios: MunicipioConEmpleos[] };

export type PaginaDeEmpleos = {
  sectores: SectorConEmpleos[];
  /** Vacío en `/empleos`, donde solo se elige. */
  vacantes: VacantePublica[];
  /** `null` si la dirección no trae municipio. */
  municipio: MunicipioConEmpleos | null;
};

/** Cuántas se enseñan. El total siempre se dice completo. */
const LIMITE = 100;

/** "Nezahualcóyotl" → "nezahualcoyotl"; "Cuautitlán Izcalli" → "cuautitlan-izcalli". */
export function slugDeMunicipio(nombre: string): string {
  return normalizar(nombre)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Junta "Toluca" y "toluca ", y se queda con la forma más usada. De más a menos vacantes. */
export function agruparEmpleos(conteo: ConteoPublico[]): SectorConEmpleos[] {
  return SECTORES.map((sector) => {
    const deSector = conteo.filter((c) => c.sector === sector);
    const porSlug = new Map<string, MunicipioConEmpleos>();
    for (const c of [...deSector].sort((a, b) => b.total - a.total)) {
      const slug = slugDeMunicipio(c.municipio);
      if (!slug) continue;
      const previo = porSlug.get(slug);
      if (previo) previo.total += c.total;
      else porSlug.set(slug, { nombre: c.municipio.trim(), slug, total: c.total });
    }
    return {
      sector,
      total: deSector.reduce((suma, c) => suma + c.total, 0),
      municipios: [...porSlug.values()].sort(
        (a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"),
      ),
    };
  });
}

export function crearServicioEmpleos(deps: {
  repo: RepositorioVistaPrevia;
  limitar: (clave: string) => Promise<void>;
}) {
  async function sectores(ip: string | null) {
    await deps.limitar(`ip:${ip ?? "sin-ip"}`);
    const conteo = await deps.repo.conteo();
    return { conteo, sectores: agruparEmpleos(conteo) };
  }

  return {
    /** Lo que va en el mapa del sitio. */
    async mapa(ip: string | null): Promise<SectorConEmpleos[]> {
      return (await sectores(ip)).sectores;
    },

    /** `null` si en ese municipio no hay vacantes del sector: esa página no existe. */
    async pagina(
      donde: { sector?: Sector | undefined; municipio?: string | undefined },
      ip: string | null,
    ): Promise<PaginaDeEmpleos | null> {
      const { conteo, sectores: todos } = await sectores(ip);
      const { sector } = donde;
      if (!sector) return { sectores: todos, vacantes: [], municipio: null };

      const slug = donde.municipio === undefined ? null : slugDeMunicipio(donde.municipio);
      if (slug === null) {
        const vacantes = await deps.repo.publicadas(LIMITE, sector, []);
        return { sectores: todos, vacantes, municipio: null };
      }
      const municipio = todos
        .find((s) => s.sector === sector)
        ?.municipios.find((m) => m.slug === slug);
      if (!municipio) return null;
      // Como están escritos en las vacantes: la base los pone primero.
      const formas = conteo
        .filter((c) => c.sector === sector && slugDeMunicipio(c.municipio) === slug)
        .map((c) => c.municipio.trim());
      const vacantes = await deps.repo.publicadas(LIMITE, sector, [...new Set(formas)]);
      return {
        sectores: todos,
        vacantes: vacantes.filter((v) => slugDeMunicipio(v.municipio) === slug),
        municipio,
      };
    },
  };
}

/** Las direcciones públicas, para `/sitemap.xml`. Sin páginas vacías. */
export function mapaDelSitio(sectores: SectorConEmpleos[], origen: string): string {
  const rutas = [
    "/",
    "/vacantes-cerca",
    "/registro",
    "/empleos",
    "/ayuda",
    ...sectores
      .filter((s) => s.total > 0)
      .flatMap((s) => [
        `/empleos/${s.sector}`,
        ...s.municipios.map((m) => `/empleos/${s.sector}/${m.slug}`),
      ]),
  ];
  // Los slugs solo traen letras, números y guiones: no hace falta escapar nada.
  const renglones = rutas.map((r) => `  <url><loc>${new URL(r, origen).href}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${renglones.join("\n")}
</urlset>
`;
}

/** Fuera de producción no se registra nada: es la misma app con datos de prueba. */
export function reglasParaBuscadores(ambiente: string, origen: string): string {
  if (ambiente !== "produccion") return "User-agent: *\nDisallow: /\n";
  const privadas = [
    "/admin",
    "/avisos",
    "/candidato",
    "/cuenta",
    "/empresa",
    "/reportar",
    "/video",
  ];
  return [
    "User-agent: *",
    ...privadas.map((ruta) => `Disallow: ${ruta}`),
    "",
    `Sitemap: ${new URL("/sitemap.xml", origen).href}`,
    "",
  ].join("\n");
}
