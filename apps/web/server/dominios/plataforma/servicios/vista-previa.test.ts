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

const vacantes = [
  vacante({ titulo: "Cocinero de línea", sector: "restaurantes", municipio: "Metepec" }),
  vacante({ titulo: "Recepcionista", municipio: "Toluca" }),
  vacante({ titulo: "Enfermera general", municipio: "Toluca" }),
  vacante({ titulo: "Enfermero de urgencias", municipio: "Metepec" }),
  vacante({ titulo: "Camillero", municipio: "metepec " }),
];

describe("armarVistaPrevia", () => {
  it("cuenta solo tu sector y cuántas hay en tu municipio, sin importar acentos ni mayúsculas", () => {
    const vista = armarVistaPrevia(vacantes, {
      sector: "salud",
      puesto: "Enfermería",
      municipio: "METEPEC",
    });
    expect(vista.total).toBe(4);
    expect(vista.enTuMunicipio).toBe(2);
  });

  it("enseña primero tu municipio y lo que se parece a tu puesto, máximo 3", () => {
    const vista = armarVistaPrevia(vacantes, {
      sector: "salud",
      puesto: "Enfermería",
      municipio: "Metepec",
    });
    expect(vista.muestra.map((v) => v.titulo)).toEqual([
      "Enfermero de urgencias",
      "Camillero",
      "Enfermera general",
    ]);
  });

  it("sin vacantes del sector, todo en cero", () => {
    const vista = armarVistaPrevia(vacantes, { sector: "escuelas", puesto: "", municipio: "" });
    expect(vista).toEqual({ total: 0, enTuMunicipio: 0, muestra: [] });
  });
});

describe("municipiosDe", () => {
  it("no repite municipios escritos distinto", () => {
    expect(municipiosDe(vacantes)).toEqual(["Metepec", "Toluca"]);
  });
});

describe("crearServicioVistaPrevia", () => {
  it("aplica el límite por IP antes de leer", async () => {
    const claves: string[] = [];
    const servicio = crearServicioVistaPrevia({
      repo: { publicadas: async () => vacantes },
      limitar: async (clave) => {
        claves.push(clave);
      },
    });
    const { resultado, municipios } = await servicio.consultar(null, "1.2.3.4");
    expect(claves).toEqual(["ip:1.2.3.4"]);
    expect(resultado).toBeNull();
    expect(municipios).toHaveLength(2);
  });
});

describe("contarPorSector", () => {
  it("cuenta las publicadas de cada sector", () => {
    expect(contarPorSector(vacantes)).toEqual({ salud: 4, restaurantes: 1 });
  });
});
