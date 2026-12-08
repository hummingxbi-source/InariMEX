import { describe, expect, it } from "vitest";
import { esquemaEntrar, esquemaRestablecer } from "./acceso";

describe("esquemaEntrar", () => {
  const base = { correo: "  Ana@Correo.COM ", contrasena: "x", tokenHumano: "t" };

  it("normaliza el correo y lee la casilla", () => {
    const datos = esquemaEntrar.parse({ ...base, recordar: "on" });
    expect(datos.correo).toBe("ana@correo.com");
    expect(datos.recordar).toBe(true);
    expect(esquemaEntrar.parse(base).recordar).toBe(false);
  });

  it("rechaza un correo inválido con un mensaje claro", () => {
    const r = esquemaEntrar.safeParse({ ...base, correo: "ana@" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain("correo válido");
  });

  it("exige la verificación de persona", () => {
    expect(esquemaEntrar.safeParse({ ...base, tokenHumano: "" }).success).toBe(false);
  });
});

describe("esquemaRestablecer", () => {
  const base = {
    tokenHash: "abcdefghijkl",
    contrasena: "una-clave-larga",
    confirmacion: "una-clave-larga",
  };

  it("acepta contraseñas iguales de 10 o más", () => {
    expect(esquemaRestablecer.safeParse(base).success).toBe(true);
  });

  it("rechaza contraseñas cortas", () => {
    const r = esquemaRestablecer.safeParse({ ...base, contrasena: "corta", confirmacion: "corta" });
    expect(r.error?.issues[0]?.message).toBe("Usa al menos 10 caracteres");
  });

  it("marca la confirmación cuando no coincide", () => {
    const r = esquemaRestablecer.safeParse({ ...base, confirmacion: "otra-clave-larga" });
    expect(r.error?.issues[0]?.path).toEqual(["confirmacion"]);
  });
});
