import { describe, expect, it, vi } from "vitest";
import { autorizar, definirRegla, reglasBase } from "./autorizar";
import { NoAutenticado, Prohibido } from "./errores";
import { ID_ANA, ID_BETO } from "./pruebas/apoyo";
import type { Sesion } from "./sesion/sesion";

function sesion(rol: Sesion["rol"], aal: Sesion["aal"] = "aal1", usuarioId = ID_ANA): Sesion {
  return {
    v: 1,
    usuarioId,
    rol,
    aal,
    tokenAcceso: "t",
    tokenRenovacion: "r",
    expiraEn: 0,
    creadaEn: 0,
    recordar: false,
  };
}

// Regla de ejemplo como la que A escribiría en su permisos.ts.
const editarCv = definirRegla<{ candidatoId: string }>(
  "candidato.cv.editar",
  (u, cv) => u.rol === "candidato" && cv.candidatoId === u.id,
);

describe("autorizar", () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);

  it("sin sesión responde 401", () => {
    expect(() => autorizar(null, reglasBase.conSesion)).toThrow(NoAutenticado);
  });

  it("devuelve el usuario tomado de la sesión", () => {
    expect(autorizar(sesion("empresa"), reglasBase.esEmpresa)).toEqual({
      id: ID_ANA,
      rol: "empresa",
      aal: "aal1",
    });
  });

  it("con rol equivocado responde 403", () => {
    expect(() => autorizar(sesion("candidato"), reglasBase.esEmpresa)).toThrow(Prohibido);
  });

  it("el dueño edita su recurso; otro con el mismo rol no", () => {
    expect(autorizar(sesion("candidato"), editarCv, { candidatoId: ID_ANA }).id).toBe(ID_ANA);
    expect(() =>
      autorizar(sesion("candidato", "aal1", ID_BETO), editarCv, { candidatoId: ID_ANA }),
    ).toThrow(Prohibido);
  });

  it("admin sin segundo factor no es admin", () => {
    expect(() => autorizar(sesion("admin", "aal1"), reglasBase.esAdmin)).toThrow(Prohibido);
    expect(autorizar(sesion("admin", "aal2"), reglasBase.esAdmin).rol).toBe("admin");
  });

  it("si la regla falla por error, niega el permiso", () => {
    const rota = definirRegla("rota", () => {
      throw new Error("bug");
    });
    expect(() => autorizar(sesion("admin", "aal2"), rota)).toThrow(Prohibido);
  });
});
