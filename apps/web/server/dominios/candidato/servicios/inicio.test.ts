import type { Turno } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import { atajosDeBusqueda, elegirParaInicio, MAXIMO_EN_LISTA } from "./inicio";

const vacante = (id: string, municipio: string | null = "Metepec", turno: Turno = "matutino") => ({
  id,
  sector: "salud" as const,
  municipio,
  turno,
  sueldoMin: 12000,
  sueldoMax: 15000,
  habilidades: [],
  experienciaMinMeses: 0,
  escolaridadMin: null,
  coincidencia: { porcentaje: 90, razones: [] },
});

describe("elegirParaInicio (D-036)", () => {
  it("la primera es la principal y las demás siguen en orden", () => {
    const r = elegirParaInicio([vacante("a"), vacante("b"), vacante("c")], new Set());
    expect(r.principal?.id).toBe("a");
    expect(r.siguientes.map((v) => v.id)).toEqual(["b", "c"]);
    expect(r.total).toBe(3);
  });

  it("no recomienda una vacante a la que ya se postuló, ni la cuenta", () => {
    const r = elegirParaInicio([vacante("a"), vacante("b")], new Set(["a"]));
    expect(r.principal?.id).toBe("b");
    expect(r.siguientes).toEqual([]);
    expect(r.total).toBe(1);
  });

  it("corta la lista, pero el total dice cuántas hay de verdad", () => {
    const muchas = Array.from({ length: 12 }, (_, i) => vacante(`v${i}`));
    const r = elegirParaInicio(muchas, new Set());
    expect(r.siguientes).toHaveLength(MAXIMO_EN_LISTA);
    expect(r.total).toBe(12);
  });

  it("sin vacantes no hay principal", () => {
    expect(elegirParaInicio([], new Set())).toEqual({ principal: null, siguientes: [], total: 0 });
  });
});

describe("atajosDeBusqueda (D-036)", () => {
  it("usa su municipio (sin importar acentos) y el primer turno con vacantes", () => {
    const vacantes = [vacante("a", "Coyoacán", "mixto"), vacante("b", "Metepec", "mixto")];
    expect(
      atajosDeBusqueda({ municipio: "coyoacan", turnos: ["nocturno", "mixto"] }, vacantes),
    ).toEqual({ municipio: "Coyoacán", turno: "mixto" });
  });

  it("no ofrece un atajo que no da resultados", () => {
    expect(atajosDeBusqueda({ municipio: "Toluca", turnos: ["nocturno"] }, [vacante("a")])).toEqual(
      {
        municipio: null,
        turno: null,
      },
    );
    expect(atajosDeBusqueda({ municipio: null, turnos: [] }, [vacante("a", null)])).toEqual({
      municipio: null,
      turno: null,
    });
  });
});
