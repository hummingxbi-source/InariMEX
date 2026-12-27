import type { PesosCoincidencia } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import type { Cv } from "../tipos";
import {
  calcularCoincidencia,
  MINIMO_PARA_TI,
  ordenarParaTi,
  separarPorMinimo,
  type VacanteComparable,
} from "./coincidencia";

const HOY = new Date("2026-12-09T12:00:00Z");

/** Los de inicio (D-108): suman 100. */
const PESOS: PesosCoincidencia = {
  zona: 25,
  turno: 20,
  sueldo: 20,
  habilidades: 20,
  experiencia: 10,
  escolaridad: 5,
};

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
    camposSector: null,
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
    expect(calcularCoincidencia(ana(), vacante(), PESOS, HOY)?.porcentaje).toBe(100);
  });

  it("si el sector no coincide, no sale en 'Para ti'", () => {
    expect(calcularCoincidencia(ana(), vacante({ sector: "restaurantes" }), PESOS, HOY)).toBeNull();
    expect(calcularCoincidencia(ana({ sector: null }), vacante(), PESOS, HOY)).toBeNull();
  });

  it("otro municipio baja la zona a la mitad (25 → 12.5)", () => {
    expect(
      calcularCoincidencia(ana(), vacante({ municipio: "Toluca" }), PESOS, HOY)?.porcentaje,
    ).toBe(88);
  });

  it("turno distinto resta 20; si alguno es mixto, solo 10", () => {
    expect(
      calcularCoincidencia(ana(), vacante({ turno: "nocturno" }), PESOS, HOY)?.porcentaje,
    ).toBe(90);
    expect(
      calcularCoincidencia(
        ana({ turnos: ["matutino"] }),
        vacante({ turno: "nocturno" }),
        PESOS,
        HOY,
      )?.porcentaje,
    ).toBe(80);
  });

  // Los mismos casos están en supabase/tests/72_sueldo_contra_el_minimo.test.sql: si cambias uno,
  // cambia el otro (D-133). Lo demás del CV cumple, así que el total es 80 + lo del sueldo.
  it.each([
    { esperas: null, min: 10000, max: 12000, total: 100 },
    { esperas: 9000, min: 10000, max: 12000, total: 100 },
    { esperas: 10000, min: 10000, max: 12000, total: 100 },
    { esperas: 10625, min: 10000, max: 12000, total: 98 },
    { esperas: 11000, min: 10000, max: 12000, total: 96 },
    { esperas: 12000, min: 10000, max: 12000, total: 92 },
    { esperas: 12500, min: 10000, max: 12000, total: 90 },
    { esperas: 15000, min: 10000, max: 12000, total: 80 },
    { esperas: 30000, min: 10000, max: 12000, total: 80 },
    { esperas: 25000, min: 10000, max: 30000, total: 80 },
    { esperas: 14000, min: null, max: null, total: 100 },
  ])("sueldo contra el mínimo del rango: esperas $esperas de $min a $max = $total %", (caso) => {
    const v = vacante({ sueldoMin: caso.min, sueldoMax: caso.max });
    const cv = ana({ sueldoMin: caso.esperas, sueldoMax: null });
    expect(calcularCoincidencia(cv, v, PESOS, HOY)?.porcentaje).toBe(caso.total);
  });

  it("explica el sueldo con lo que paga la vacante", () => {
    const sueldo = (esperas: number) =>
      calcularCoincidencia(ana({ sueldoMin: esperas }), vacante(), PESOS, HOY)?.razones.find(
        (r) => r.clave === "sueldo",
      );
    expect(sueldo(14000)).toEqual({
      clave: "sueldo",
      cumple: "si",
      texto: "Paga desde $15,000, dentro de lo que buscas",
    });
    expect(sueldo(16000)).toMatchObject({
      cumple: "parcial",
      texto: "Paga de $15,000 a $18,000 y tú buscas desde $16,000",
    });
    expect(sueldo(21000)).toMatchObject({
      cumple: "parcial",
      texto: "Paga hasta $18,000 y tú buscas desde $21,000",
    });
    expect(sueldo(23000)?.cumple).toBe("no");
  });

  it("cuenta habilidades y certificaciones sin importar acentos ni mayúsculas", () => {
    const c = calcularCoincidencia(ana({ certificaciones: [] }), vacante(), PESOS, HOY);
    expect(c?.razones.find((r) => r.clave === "habilidades")?.texto).toBe(
      "Tienes 1 de 2 habilidades que piden",
    );
  });

  it("escolaridad por debajo de la que piden", () => {
    const c = calcularCoincidencia(ana(), vacante({ escolaridadMin: "maestria" }), PESOS, HOY);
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
      PESOS,
      HOY,
    );
    expect(lista.map((v) => v.id)).toEqual(["a", "b"]);
  });

  it("cuenta con los pesos que recibe, no con unos fijos (D-108)", () => {
    const deNoche = vacante({ turno: "nocturno" });
    const soloMatutino = ana({ turnos: ["matutino"] });
    expect(calcularCoincidencia(soloMatutino, deNoche, PESOS, HOY)?.porcentaje).toBe(80);
    const otros = { ...PESOS, zona: 5, turno: 40 };
    expect(calcularCoincidencia(soloMatutino, deNoche, otros, HOY)?.porcentaje).toBe(60);
    const sinTurno = { ...PESOS, zona: 45, turno: 0 };
    expect(calcularCoincidencia(soloMatutino, deNoche, sinTurno, HOY)?.porcentaje).toBe(100);
  });
});

describe("mínimo de 40 % (Luis, 15 dic; D-131)", () => {
  const con = (id: string, porcentaje: number | null) => ({
    id,
    coincidencia: porcentaje === null ? null : { porcentaje, razones: [] },
  });

  it("40 entra, 39 no, y las de otro sector tampoco", () => {
    expect(MINIMO_PARA_TI).toBe(40);
    const { paraTi, otras } = separarPorMinimo([
      con("a", 85),
      con("b", 40),
      con("c", 39),
      con("d", null),
    ]);
    expect(paraTi.map((v) => v.id)).toEqual(["a", "b"]);
    expect(otras.map((v) => v.id)).toEqual(["c", "d"]);
  });

  it("sin vacantes, las dos listas van vacías", () => {
    expect(separarPorMinimo([])).toEqual({ paraTi: [], otras: [] });
  });
});
