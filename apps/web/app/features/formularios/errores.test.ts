import { esquemaDatosFiscales, esquemaVacanteCondiciones } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import { erroresDe, leerFormulario } from "./errores";

describe("errores en el navegador", () => {
  it("da un mensaje por campo, igual que el servidor", () => {
    const e = erroresDe(esquemaDatosFiscales, { rfc: "ABC", razonSocial: "Fonda", cpFiscal: "1" });
    expect(Object.keys(e).sort()).toEqual(["cpFiscal", "rfc"]);
    expect(e.rfc).toBe("Llevas 3 caracteres. El RFC tiene 12 (empresa) o 13 (persona física)");
  });

  it("junta las casillas de una lista, aunque venga vacía", () => {
    const f = new FormData();
    f.append("prestaciones", "de_ley");
    f.append("prestaciones", "vales");
    f.append("turno", "matutino");
    expect(leerFormulario(f, ["prestaciones"])).toEqual({
      prestaciones: ["de_ley", "vales"],
      turno: "matutino",
    });
    const vacia = leerFormulario(new FormData(), ["prestaciones"]);
    expect(erroresDe(esquemaVacanteCondiciones, vacia)).toHaveProperty("sueldoMin");
  });
});
