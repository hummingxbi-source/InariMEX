import { esquemaFiltrosVacantes, type FiltrosVacantes } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import type { Cv } from "../tipos";
import {
  buscarVacantes,
  hayFiltros,
  municipiosConVacantes,
  type VacanteBuscable,
} from "./busqueda";

const HOY = new Date("2026-12-09T12:00:00Z");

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
      HOY,
    );
    expect(r.map((v) => v.titulo)).toEqual(["Auxiliar de enfermería"]);
  });

  it("en 'todos', las de otro sector salen al final y sin porcentaje", () => {
    const r = buscarVacantes(
      ana(),
      [vacante({ sector: "restaurantes", titulo: "Cocinero" }), vacante()],
      filtros({ sector: "todos" }),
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
    expect(buscarVacantes(ana(), lista, filtros({ q: "ENFERMERIA" }), HOY)).toHaveLength(1);
    expect(buscarVacantes(ana(), lista, filtros({ q: "traslado" }), HOY)).toHaveLength(1);
    expect(buscarVacantes(ana(), lista, filtros({ q: "clínica ficticia" }), HOY)).toHaveLength(2);
    expect(buscarVacantes(ana(), lista, filtros({ q: "plomero" }), HOY)).toHaveLength(0);
  });

  it("municipio, turno y contrato", () => {
    const lista = [
      vacante({ municipio: "Toluca" }),
      vacante({ turno: "nocturno" }),
      vacante({ contrato: "temporal" }),
    ];
    expect(buscarVacantes(ana(), lista, filtros({ municipio: "toluca" }), HOY)).toHaveLength(1);
    expect(buscarVacantes(ana(), lista, filtros({ turno: "nocturno" }), HOY)).toHaveLength(1);
    expect(buscarVacantes(ana(), lista, filtros({ contrato: "temporal" }), HOY)).toHaveLength(1);
  });

  it("'que pague al menos' usa el sueldo máximo y deja fuera las que no dicen sueldo", () => {
    const lista = [
      vacante({ sueldoMin: 9000, sueldoMax: 12000 }),
      vacante({ sueldoMin: 18000, sueldoMax: null }),
      vacante({ sueldoMin: null, sueldoMax: null }),
    ];
    const r = buscarVacantes(ana(), lista, filtros({ sueldo: "15000" }), HOY);
    expect(r.map((v) => v.sueldoMin)).toEqual([18000]);
  });

  it("'publicadas esta semana' deja solo las de los últimos 7 días", () => {
    const lista = [vacante(), vacante({ publicadaEn: "2026-11-20T10:00:00Z" })];
    expect(buscarVacantes(ana(), lista, filtros({ semana: "1" }), HOY)).toHaveLength(1);
  });

  it("sin sector en el CV y sin elegir uno, no hay resultados", () => {
    expect(buscarVacantes(ana({ sector: null }), [vacante()], filtros(), HOY)).toHaveLength(0);
  });

  it("los municipios del filtro salen sin repetir y en orden", () => {
    const lista = [vacante({ municipio: "Toluca" }), vacante({ municipio: "metepec" }), vacante()];
    expect(municipiosConVacantes(lista)).toEqual(["metepec", "Toluca"]);
  });
});
