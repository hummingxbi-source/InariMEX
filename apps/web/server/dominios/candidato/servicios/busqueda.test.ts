import {
  esquemaFiltrosVacantes,
  type FiltrosVacantes,
  type PesosCoincidencia,
} from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import type { Cv } from "../tipos";
import {
  buscarVacantes,
  hayFiltros,
  listarVacantes,
  municipiosConVacantes,
  type VacanteBuscable,
} from "./busqueda";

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

const ana = (cambios: Partial<Cv> = {}) =>
  ({
    municipio: "Metepec",
    sector: "salud",
    sinExperiencia: true,
    sueldoMin: 14000,
    sueldoMax: 17000,
    turnos: ["matutino"],
    habilidades: ["Curaciones"],
    experiencias: [],
    formaciones: [],
    certificaciones: [],
    ...cambios,
  }) as unknown as Cv;

let n = 0;
const vacante = (cambios: Partial<VacanteBuscable & { id: string }> = {}) => ({
  id: `v${++n}`,
  titulo: "Auxiliar de enfermería",
  empresaNombre: "Clínica Ficticia",
  area: "Hospitalización",
  descripcion: "Apoyo en curaciones y signos vitales",
  contrato: "planta" as const,
  publicadaEn: "2026-12-08T10:00:00Z",
  sector: "salud" as const,
  municipio: "Metepec",
  turno: "matutino" as const,
  sueldoMin: 12000,
  sueldoMax: 15000,
  habilidades: ["Curaciones"],
  experienciaMinMeses: 0,
  escolaridadMin: null,
  ...cambios,
});

const filtros = (datos: Record<string, string> = {}): FiltrosVacantes =>
  esquemaFiltrosVacantes.parse(datos);

describe("filtros en la URL (RF-31)", () => {
  it("sin nada en la URL no hay filtros", () => {
    expect(hayFiltros(filtros())).toBe(false);
  });

  it("lo que no sirve se ignora en vez de dar error", () => {
    const f = filtros({ turno: "lunar", sueldo: "999", sector: "minería", semana: "sí" });
    expect(f).toMatchObject({ turno: null, sueldo: null, sector: null, semana: false });
    expect(hayFiltros(f)).toBe(false);
  });

  it("'otras' solo acepta 1 y no cuenta como filtro (D-131)", () => {
    expect(filtros({ otras: "1" }).otras).toBe(true);
    expect(filtros({ otras: "si" }).otras).toBe(false);
    expect(filtros().otras).toBe(false);
    expect(hayFiltros(filtros({ otras: "1" }))).toBe(false);
  });

  it("lee los valores válidos", () => {
    expect(
      filtros({ q: "  cocina ", sueldo: "12000", semana: "1", sector: "todos" }),
    ).toMatchObject({ q: "cocina", sueldo: 12000, semana: true, sector: "todos" });
  });
});

describe("buscar vacantes (RF-31)", () => {
  it("sin sector elegido, busca en el sector del candidato", () => {
    const r = buscarVacantes(
      ana(),
      [vacante(), vacante({ sector: "restaurantes", titulo: "Cocinero" })],
      filtros(),
      PESOS,
      HOY,
    );
    expect(r.map((v) => v.titulo)).toEqual(["Auxiliar de enfermería"]);
  });

  it("en 'todos', las de otro sector salen al final y sin porcentaje", () => {
    const r = buscarVacantes(
      ana(),
      [vacante({ sector: "restaurantes", titulo: "Cocinero" }), vacante()],
      filtros({ sector: "todos" }),
      PESOS,
      HOY,
    );
    expect(r.map((v) => v.titulo)).toEqual(["Auxiliar de enfermería", "Cocinero"]);
    expect(r[1]?.coincidencia).toBeNull();
    expect(r[0]?.coincidencia?.porcentaje).toBeGreaterThan(0);
  });

  it("la palabra clave ignora acentos y mayúsculas y busca en habilidades y empresa", () => {
    const lista = [
      vacante({ titulo: "Camillero", habilidades: ["Traslado de pacientes"] }),
      vacante(),
    ];
    expect(buscarVacantes(ana(), lista, filtros({ q: "ENFERMERIA" }), PESOS, HOY)).toHaveLength(1);
    expect(buscarVacantes(ana(), lista, filtros({ q: "traslado" }), PESOS, HOY)).toHaveLength(1);
    expect(
      buscarVacantes(ana(), lista, filtros({ q: "clínica ficticia" }), PESOS, HOY),
    ).toHaveLength(2);
    expect(buscarVacantes(ana(), lista, filtros({ q: "plomero" }), PESOS, HOY)).toHaveLength(0);
  });

  it("municipio, turno y contrato", () => {
    const lista = [
      vacante({ municipio: "Toluca" }),
      vacante({ turno: "nocturno" }),
      vacante({ contrato: "temporal" }),
    ];
    expect(buscarVacantes(ana(), lista, filtros({ municipio: "toluca" }), PESOS, HOY)).toHaveLength(
      1,
    );
    expect(buscarVacantes(ana(), lista, filtros({ turno: "nocturno" }), PESOS, HOY)).toHaveLength(
      1,
    );
    expect(
      buscarVacantes(ana(), lista, filtros({ contrato: "temporal" }), PESOS, HOY),
    ).toHaveLength(1);
  });

  it("'que pague al menos' usa el sueldo máximo y deja fuera las que no dicen sueldo", () => {
    const lista = [
      vacante({ sueldoMin: 9000, sueldoMax: 12000 }),
      vacante({ sueldoMin: 18000, sueldoMax: null }),
      vacante({ sueldoMin: null, sueldoMax: null }),
    ];
    const r = buscarVacantes(ana(), lista, filtros({ sueldo: "15000" }), PESOS, HOY);
    expect(r.map((v) => v.sueldoMin)).toEqual([18000]);
  });

  it("'publicadas esta semana' deja solo las de los últimos 7 días", () => {
    const lista = [vacante(), vacante({ publicadaEn: "2026-11-20T10:00:00Z" })];
    expect(buscarVacantes(ana(), lista, filtros({ semana: "1" }), PESOS, HOY)).toHaveLength(1);
  });

  it("sin sector en el CV y sin elegir uno, no hay resultados", () => {
    expect(buscarVacantes(ana({ sector: null }), [vacante()], filtros(), PESOS, HOY)).toHaveLength(
      0,
    );
  });

  it("los municipios del filtro salen sin repetir y en orden", () => {
    const lista = [vacante({ municipio: "Toluca" }), vacante({ municipio: "metepec" }), vacante()];
    expect(municipiosConVacantes(lista)).toEqual(["metepec", "Toluca"]);
  });
});

describe("la pestaña Vacantes y el mínimo de 40 % (D-131)", () => {
  const completa = (cambios: Partial<Cv> = {}) =>
    ana({
      nombre: "Ana",
      celular: "5512345678",
      puestoDeseado: "Enfermera",
      disponibilidad: "inmediata",
      trasladoMin: 30,
      formaciones: [{ id: "f", grado: "tecnico", escuela: "Escuela Ficticia" }] as never,
      ...cambios,
    });
  // Otro municipio (12.5), otro turno, sueldo muy bajo, sin habilidades ni experiencia: 13 %.
  const lejana = {
    municipio: "Toluca",
    turno: "nocturno" as const,
    sueldoMin: 5000,
    sueldoMax: 6000,
    habilidades: ["Rayos X"],
    experienciaMinMeses: 24,
    escolaridadMin: "maestria" as const,
  };
  const todas = [
    vacante({ id: "cocina", sector: "restaurantes" }),
    vacante({ id: "lejana", ...lejana }),
    vacante({ id: "buena" }),
  ];
  const lista = (cv: Cv, datos: Record<string, string> = {}, vacantes = todas) => {
    const r = listarVacantes(cv, vacantes, filtros(datos), PESOS, HOY);
    return { ...r, vacantes: r.vacantes.map((v) => v.id) };
  };

  it("sin filtros enseña solo las de 40 % o más y dice que hay otras", () => {
    expect(lista(completa())).toEqual({ modo: "para_ti", vacantes: ["buena"], hayOtras: true });
  });

  it("'otras' enseña las de su sector con menos de 40 % y luego las de otros", () => {
    expect(lista(completa(), { otras: "1" })).toMatchObject({
      modo: "otras",
      vacantes: ["lejana", "cocina"],
    });
  });

  it("si buscó o filtró no hay mínimo, aunque la dirección traiga 'otras'", () => {
    expect(lista(completa(), { q: "enfermería", otras: "1" })).toEqual({
      modo: "busqueda",
      vacantes: ["buena", "lejana"],
      hayOtras: false,
    });
  });

  it("con el CV incompleto tampoco hay mínimo: todas las de su sector", () => {
    const incompleta = completa({ turnos: [] });
    expect(lista(incompleta).modo).toBe("sector");
    expect([...lista(incompleta).vacantes].sort()).toEqual(["buena", "lejana"]);
  });

  it("si ninguna llega a 40 %, la lista va vacía pero hay otras", () => {
    const pocas = todas.filter((v) => v.id !== "buena");
    expect(lista(completa(), {}, pocas)).toEqual({
      modo: "para_ti",
      vacantes: [],
      hayOtras: true,
    });
  });

  it("sin vacantes no ofrece otras", () => {
    expect(lista(completa(), {}, [])).toEqual({ modo: "para_ti", vacantes: [], hayOtras: false });
  });
});
