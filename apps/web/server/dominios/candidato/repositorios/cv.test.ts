import { describe, expect, it } from "vitest";
import { jwtFalso } from "../../../nucleo/pruebas/apoyo";
import { correoDelToken } from "./cv";

describe("correoDelToken", () => {
  it("lee el correo del token, con acentos", () => {
    expect(correoDelToken(jwtFalso({ email: "maría@prueba.test" }))).toBe("maría@prueba.test");
  });

  it("devuelve null si el token no trae correo o está dañado", () => {
    expect(correoDelToken(jwtFalso({ sub: "x" }))).toBeNull();
    expect(correoDelToken("no-es-un-token")).toBeNull();
  });
});
