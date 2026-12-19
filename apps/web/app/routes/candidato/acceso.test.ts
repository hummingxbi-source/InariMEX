import { describe, expect, it, vi } from "vitest";
import { NoAutenticado } from "../../../server/nucleo";

vi.mock("../../../server/dominios/candidato", async (original) => ({
  ...(await original<typeof import("../../../server/dominios/candidato")>()),
  servicioDeCv: () => ({
    obtener: async () => {
      throw new NoAutenticado();
    },
  }),
}));

const { cvDelCandidato } = await import("./acceso.server");

describe("sesión de una cuenta que ya no es candidato", () => {
  it("cierra la sesión y manda a /entrar en lugar de fallar", async () => {
    const acceso = {
      usuario: { id: "u1", rol: "candidato" },
      sesion: {},
      encabezados: new Headers({ "Cache-Control": "private, no-store" }),
    } as unknown as Parameters<typeof cvDelCandidato>[2];
    const respuesta = await cvDelCandidato(
      new Request("https://inarimex.test/candidato"),
      {},
      acceso,
    ).catch((e: unknown) => e);
    expect(respuesta).toBeInstanceOf(Response);
    const r = respuesta as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("/entrar?siguiente=%2Fcandidato");
    expect(r.headers.get("Set-Cookie")).toContain("__Host-sesion=");
  });
});
