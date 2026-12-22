import { describe, expect, it } from "vitest";
import { esquemaEntrar, esquemaRegistro, esquemaRestablecer, esquemaSegundoFactor } from "./acceso";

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

describe("esquemaRegistro", () => {
  const base = {
    rol: "candidato",
    nombre: "  Ana Prueba ",
    correo: "Ana@Correo.test",
    contrasena: "una-clave-larga",
    aceptaLegales: "on",
    mayorDeEdad: "on",
    tokenHumano: "t",
  };

  it("acepta un registro completo y limpia nombre y correo", () => {
    const r = esquemaRegistro.parse(base);
    expect(r).toMatchObject({
      nombre: "Ana Prueba",
      correo: "ana@correo.test",
      aceptaLegales: true,
    });
  });

  it("no deja registrarse como admin", () => {
    expect(esquemaRegistro.safeParse({ ...base, rol: "admin" }).success).toBe(false);
  });

  it("exige aceptar el aviso y ser mayor de edad", () => {
    const { aceptaLegales: _a, mayorDeEdad: _m, ...sinCasillas } = base;
    const r = esquemaRegistro.safeParse(sinCasillas);
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(["aceptaLegales", "mayorDeEdad"]);
  });
});

describe("esquemaSegundoFactor", () => {
  it("acepta el código con el espacio que ponen algunas apps", () => {
    expect(esquemaSegundoFactor.parse({ codigo: "123 456" }).codigo).toBe("123456");
  });

  it.each(["", "12345", "1234567", "abcdef"])("rechaza %o", (codigo) => {
    expect(esquemaSegundoFactor.safeParse({ codigo }).success).toBe(false);
  });
});
