import { describe, expect, it } from "vitest";
import { jwtFalso } from "../../../nucleo/pruebas/apoyo";
import { busquedaDelToken, correoDelToken } from "./cv";

describe("correoDelToken", () => {
  it("lee el correo del token, con acentos", () => {
    expect(correoDelToken(jwtFalso({ email: "maría@prueba.test" }))).toBe("maría@prueba.test");
  });

  it("devuelve null si el token no trae correo o está dañado", () => {
    expect(correoDelToken(jwtFalso({ sub: "x" }))).toBeNull();
    expect(correoDelToken("no-es-un-token")).toBeNull();
  });
});

describe("busquedaDelToken", () => {
  it("lee lo que buscó antes de registrarse", () => {
    const token = jwtFalso({
      user_metadata: { busqueda: { sector: "salud", puesto: "Enfermera", municipio: "Metepec" } },
    });
    expect(busquedaDelToken(token)).toEqual({
      sector: "salud",
      puesto: "Enfermera",
      municipio: "Metepec",
    });
  });

  it("ignora un sector que no existe o datos demasiado largos (user_metadata no es de confianza)", () => {
    expect(
      busquedaDelToken(jwtFalso({ user_metadata: { busqueda: { sector: "minas" } } })),
    ).toBeNull();
    expect(
      busquedaDelToken(
        jwtFalso({ user_metadata: { busqueda: { sector: "salud", puesto: "x".repeat(500) } } }),
      ),
    ).toBeNull();
    expect(busquedaDelToken(jwtFalso({ sub: "x" }))).toBeNull();
  });
});
