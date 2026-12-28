import { describe, expect, it, vi } from "vitest";
import type { VacantePublica } from "../repositorios/vista-previa";
import {
  agruparEmpleos,
  crearServicioEmpleos,
  mapaDelSitio,
  reglasParaBuscadores,
  slugDeMunicipio,
} from "./empleos";

const ORIGEN = "https://app.prueba.test";
const conteo = [
  { sector: "salud", municipio: "Metepec", total: 4 },
  { sector: "salud", municipio: "metepec ", total: 1 },
  { sector: "salud", municipio: "Nezahualcóyotl", total: 9 },
  { sector: "salud", municipio: "", total: 2 },
  { sector: "restaurantes", municipio: "Cuautitlán Izcalli", total: 1 },
];
const vacante = (titulo: string, municipio: string): VacantePublica => ({
  titulo,
  sector: "salud",
  municipio,
  sueldoMin: 10000,
  sueldoMax: 12000,
  turno: null,
  empresaNombre: "Empresa",
});

function preparar() {
  const publicadas = vi.fn(async () => [
    vacante("Enfermera", "Metepec"),
    vacante("Camillero", "metepec "),
    vacante("Médica", "Nezahualcóyotl"),
  ]);
  const limitar = vi.fn(async () => {});
  const repo = { conteo: async () => conteo, publicadas };
  return { publicadas, limitar, servicio: crearServicioEmpleos({ repo, limitar }) };
}

it.each([
  ["Nezahualcóyotl", "nezahualcoyotl"],
  ["Cuautitlán Izcalli ", "cuautitlan-izcalli"],
  ["Peñón (centro)", "penon-centro"],
  ["  ", ""],
])("%j va en la dirección como %j", (nombre, slug) => {
  expect(slugDeMunicipio(nombre)).toBe(slug);
});

it("junta las formas de escribir un municipio y cuenta todas las del sector", () => {
  const [salud, restaurantes, escuelas] = agruparEmpleos(conteo);
  expect(salud).toEqual({
    sector: "salud",
    total: 16,
    municipios: [
      { nombre: "Nezahualcóyotl", slug: "nezahualcoyotl", total: 9 },
      { nombre: "Metepec", slug: "metepec", total: 5 },
    ],
  });
  expect(restaurantes?.municipios).toHaveLength(1);
  expect(escuelas).toEqual({ sector: "escuelas", total: 0, municipios: [] });
});

describe("pagina", () => {
  it("sin sector solo enseña qué hay", async () => {
    const { servicio, publicadas } = preparar();
    expect(await servicio.pagina({}, null)).toMatchObject({ vacantes: [], municipio: null });
    expect(publicadas).not.toHaveBeenCalled();
  });

  it("con municipio, solo las de ahí", async () => {
    const { servicio, publicadas, limitar } = preparar();
    const pagina = await servicio.pagina({ sector: "salud", municipio: "METEPEC" }, "1.1.1.1");
    expect(pagina?.vacantes.map((v) => v.titulo)).toEqual(["Enfermera", "Camillero"]);
    expect(pagina?.municipio).toEqual({ nombre: "Metepec", slug: "metepec", total: 5 });
    expect(publicadas).toHaveBeenCalledWith(100, "salud", ["Metepec", "metepec"]);
    expect(limitar).toHaveBeenCalledWith("ip:1.1.1.1");
  });

  it.each(["toluca", "", "%"])(
    "no existe la de un municipio sin vacantes: %j",
    async (municipio) => {
      const { servicio, publicadas } = preparar();
      expect(await servicio.pagina({ sector: "salud", municipio }, null)).toBeNull();
      expect(publicadas).not.toHaveBeenCalled();
    },
  );
});

describe("para buscadores", () => {
  it("el mapa trae las páginas con vacantes, y ninguna vacía", () => {
    const mapa = mapaDelSitio(agruparEmpleos(conteo), ORIGEN);
    expect(mapa).toContain(`<loc>${ORIGEN}/empleos/salud/nezahualcoyotl</loc>`);
    expect(mapa).toContain(`<loc>${ORIGEN}/empleos/restaurantes</loc>`);
    expect(mapa).not.toContain("escuelas");
  });

  it("solo producción se deja registrar, sin las pantallas privadas", () => {
    for (const ambiente of ["local", "staging"]) {
      expect(reglasParaBuscadores(ambiente, ORIGEN)).toBe("User-agent: *\nDisallow: /\n");
    }
    const reglas = reglasParaBuscadores("produccion", ORIGEN);
    expect(reglas).toContain("Disallow: /admin\n");
    expect(reglas).not.toMatch(/Disallow: \/\n/);
    expect(reglas).toContain(`Sitemap: ${ORIGEN}/sitemap.xml`);
  });
});
