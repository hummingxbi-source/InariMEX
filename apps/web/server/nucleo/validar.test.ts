import { esquemaEntrar } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import { EntradaInvalida } from "./errores";
import { datosDeFormulario, validar } from "./validar";

describe("validar", () => {
  it("devuelve los datos limpios", () => {
    const datos = validar(esquemaEntrar, {
      correo: "ANA@correo.test",
      contrasena: "x",
      tokenHumano: "t",
    });
    expect(datos.correo).toBe("ana@correo.test");
  });

  it("junta un mensaje por campo", () => {
    try {
      validar(esquemaEntrar, { correo: "mal", contrasena: "", tokenHumano: "t" });
      throw new Error("debió fallar");
    } catch (error) {
      expect(error).toBeInstanceOf(EntradaInvalida);
      expect(Object.keys((error as EntradaInvalida).campos).sort()).toEqual([
        "contrasena",
        "correo",
      ]);
    }
  });
});

describe("datosDeFormulario", () => {
  it("convierte FormData en objeto e ignora archivos", () => {
    const formulario = new FormData();
    formulario.append("correo", "a@b.test");
    formulario.append("foto", new Blob(["x"]), "foto.png");
    expect(datosDeFormulario(formulario)).toEqual({ correo: "a@b.test" });
  });
});
