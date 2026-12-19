import { SECTORES } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import { CERTIFICACIONES_SUGERIDAS, conComasDeMiles, ejemplosDe } from "./textos";

describe("comas de miles mientras escribes el sueldo", () => {
  it.each([
    ["9000", "9,000"],
    ["12000", "12,000"],
    ["$15,5000", "155,000"],
    ["abc", ""],
    ["007", "7"],
  ])("%s → %s", (entrada, salida) => {
    expect(conComasDeMiles(entrada)).toBe(salida);
  });
});

describe("ejemplos según el sector", () => {
  it("cada sector trae sus propios ejemplos y cursos", () => {
    for (const sector of SECTORES) {
      const e = ejemplosDe(sector);
      expect(e.habilidades.startsWith("Ej.")).toBe(true);
      expect(CERTIFICACIONES_SUGERIDAS[sector].length).toBeGreaterThanOrEqual(3);
    }
    expect(ejemplosDe("restaurantes").habilidades).not.toContain("signos vitales");
    expect(ejemplosDe(null).puesto.startsWith("Ej.")).toBe(true);
  });
});
