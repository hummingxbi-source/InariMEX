import { describe, expect, it } from "vitest";
import type { Cv } from "../tipos";
import { calcularCoincidencia, ordenarParaTi, type VacanteComparable } from "./coincidencia";

const HOY = new Date("2026-12-09T12:00:00Z");

function ana(cambios: Partial<Cv> = {}): Cv {
  return {
    candidatoId: "a",
    nombre: "Ana",
    correo: null,
    celular: null,
    municipio: "Metepec",
    codigoPostal: null,
    colonia: null,
    sector: "salud",
    puestoDeseado: "Enfermera",
    tieneFoto: false,
    fotoRuta: null,
    sinExperiencia: false,
    sueldoMin: 14000,
    sueldoMax: 17000,
    turnos: ["matutino", "mixto"],
    disponibilidad: "inmediata",
    trasladoMin: 30,
    habilidades: ["Curaciones", "Toma de signos vitales"],
    idiomas: [],
    resumen: null,
    diseno: "clasico",
    visible: true,
    experiencias: [
      {
        id: "e1",
        puesto: "Enfermera",
        empresa: "X",
        inicio: "2022-01",
        fin: null,
        actividades: null,
        actual: true,
      },
    ] as unknown as Cv["experiencias"],
    formaciones: [{ id: "f1", grado: "licenciatura" } as Cv["formaciones"][number]],
    certificaciones: [{ id: "c1", nombre: "Manejo de RPBI", emisor: null, anio: 2022 }],
    ...cambios,
  };
}

const vacante = (cambios: Partial<VacanteComparable> = {}): VacanteComparable => ({
  sector: "salud",
  municipio: "Metepec",
  turno: "matutino",
  sueldoMin: 15000,
  sueldoMax: 18000,
  habilidades: ["curaciones", "manejo de RPBI"],
  experienciaMinMeses: 12,
  escolaridadMin: "tecnico",
  ...cambios,
});

describe("coincidencia (RF-34)", () => {
  it("todo lo que piden y en tu zona: 100 %", () => {
    expect(calcularCoincidencia(ana(), vacante(), HOY)?.porcentaje).toBe(100);
  });

  it("si el sector no coincide, no sale en 'Para ti'", () => {
    expect(calcularCoincidencia(ana(), vacante({ sector: "restaurantes" }), HOY)).toBeNull();
    expect(calcularCoincidencia(ana({ sector: null }), vacante(), HOY)).toBeNull();
  });

  it("otro municipio baja la zona a la mitad (25 → 12.5)", () => {
    expect(calcularCoincidencia(ana(), vacante({ municipio: "Toluca" }), HOY)?.porcentaje).toBe(88);
  });

  it("turno distinto resta 20; si alguno es mixto, solo 10", () => {
    expect(calcularCoincidencia(ana(), vacante({ turno: "nocturno" }), HOY)?.porcentaje).toBe(90);
    expect(
      calcularCoincidencia(ana({ turnos: ["matutino"] }), vacante({ turno: "nocturno" }), HOY)
        ?.porcentaje,
    ).toBe(80);
  });

  it("si esperas más de lo que pagan, baja según la diferencia", () => {
    const c = calcularCoincidencia(ana({ sueldoMin: 21000 }), vacante(), HOY);
    expect(c?.razones.find((r) => r.clave === "sueldo")).toMatchObject({ cumple: "parcial" });
    expect(c?.porcentaje).toBe(93);
  });

  it("cuenta habilidades y certificaciones sin importar acentos ni mayúsculas", () => {
    const c = calcularCoincidencia(ana({ certificaciones: [] }), vacante(), HOY);
    expect(c?.razones.find((r) => r.clave === "habilidades")?.texto).toBe(
      "Tienes 1 de 2 habilidades que piden",
    );
  });

  it("escolaridad por debajo de la que piden", () => {
    const c = calcularCoincidencia(ana(), vacante({ escolaridadMin: "maestria" }), HOY);
    expect(c?.razones.find((r) => r.clave === "escolaridad")?.cumple).toBe("no");
    expect(c?.porcentaje).toBe(95);
  });

  it("ordena de la que más te queda a la que menos y quita otros sectores", () => {
    const lista = ordenarParaTi(
      ana(),
      [
        { id: "b", ...vacante({ turno: "nocturno" }) },
        { id: "x", ...vacante({ sector: "escuelas" }) },
        { id: "a", ...vacante() },
      ],
      HOY,
    );
    expect(lista.map((v) => v.id)).toEqual(["a", "b"]);
  });
});
