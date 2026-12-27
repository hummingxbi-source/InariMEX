import { describe, expect, it } from "vitest";
import type { VacantePublica } from "../repositorios/vista-previa";
import {
  armarVistaPrevia,
  contarPorSector,
  crearServicioVistaPrevia,
  municipiosDe,
} from "./vista-previa";

const vacante = (v: Partial<VacantePublica>): VacantePublica => ({
  titulo: "Puesto",
  sector: "salud",
  municipio: "Toluca",
  sueldoMin: 10000,
  sueldoMax: 12000,
  turno: "matutino",
  empresaNombre: "Empresa",
  ...v,
});

const conteo = [
  { sector: "salud", municipio: "Toluca", total: 180 },
  { sector: "salud", municipio: "Metepec", total: 40 },
  { sector: "restaurantes", municipio: "Metepec", total: 3 },
  { sector: "salud", municipio: "metepec ", total: 1 },
];

const vacantes = [
  vacante({ titulo: "Recepcionista", municipio: "Toluca" }),
  vacante({ titulo: "Enfermera general", municipio: "Toluca" }),
  vacante({ titulo: "Enfermero de urgencias", municipio: "Metepec" }),
  vacante({ titulo: "Camillero", municipio: "metepec " }),
];

const busqueda = { sector: "salud", puesto: "Enfermería", municipio: "METEPEC" };

describe("armarVistaPrevia", () => {
  it("cuenta todas las de tu sector y tu municipio, aunque sean más que la muestra", () => {
    const vista = armarVistaPrevia(conteo, vacantes, busqueda);
    expect(vista.total).toBe(221);
    expect(vista.enTuMunicipio).toBe(41);
  });

  it("enseña primero tu municipio y lo que se parece a tu puesto, máximo 3", () => {
    const vista = armarVistaPrevia(conteo, vacantes, busqueda);
    expect(vista.muestra.map((v) => v.titulo)).toEqual([
      "Enfermero de urgencias",
      "Camillero",
      "Enfermera general",
    ]);
  });

  it("sin vacantes del sector, todo en cero", () => {
    const vista = armarVistaPrevia(conteo, [], { sector: "escuelas", puesto: "", municipio: "" });
    expect(vista).toEqual({ total: 0, enTuMunicipio: 0, muestra: [] });
  });
});

describe("municipiosDe", () => {
  it("no repite municipios escritos distinto", () => {
    expect(municipiosDe(conteo)).toEqual(["Metepec", "Toluca"]);
  });
});

describe("contarPorSector", () => {
  it("suma las publicadas de cada sector", () => {
    expect(contarPorSector(conteo)).toEqual({ salud: 221, restaurantes: 3 });
  });
});

describe("crearServicioVistaPrevia", () => {
  function preparar() {
    const pedidos: unknown[] = [];
    const claves: string[] = [];
    const servicio = crearServicioVistaPrevia({
      repo: {
        conteo: async () => conteo,
        publicadas: async (...pedido) => {
          pedidos.push(pedido);
          return vacantes;
        },
      },
      limitar: async (clave) => {
        claves.push(clave);
      },
    });
    return { servicio, pedidos, claves };
  }

  it("sin búsqueda solo cuenta, y aplica el límite por IP", async () => {
    const { servicio, pedidos, claves } = preparar();
    const { resultado, municipios } = await servicio.consultar(null, "1.2.3.4");
    expect(claves).toEqual(["ip:1.2.3.4"]);
    expect(resultado).toBeNull();
    expect(municipios).toHaveLength(2);
    expect(pedidos).toEqual([]);
  });

  it("pide la muestra de tu sector, con tu municipio como está escrito en las vacantes", async () => {
    const { servicio, pedidos } = preparar();
    await servicio.consultar(busqueda, null);
    expect(pedidos).toEqual([[100, "salud", ["Metepec", "metepec "]]]);
  });

  it("si se pasa del límite, no lee nada", async () => {
    let lecturas = 0;
    const servicio = crearServicioVistaPrevia({
      repo: {
        conteo: async () => {
          lecturas++;
          return conteo;
        },
        publicadas: async () => vacantes,
      },
      limitar: async () => {
        throw new Error("límite");
      },
    });
    await expect(servicio.consultar(busqueda, null)).rejects.toThrow("límite");
    expect(lecturas).toBe(0);
  });
});
