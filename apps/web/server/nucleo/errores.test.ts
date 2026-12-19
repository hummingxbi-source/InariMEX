import { describe, expect, it, vi } from "vitest";
import { aRespuesta, DemasiadasPeticiones, EntradaInvalida, Prohibido } from "./errores";

describe("aRespuesta", () => {
  it("convierte errores de la app en su estado y mensaje", async () => {
    const r = aRespuesta(new Prohibido());
    expect(r.status).toBe(403);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual({
      error: { codigo: "prohibido", mensaje: "No tienes permiso para hacer esto." },
    });
  });

  it("incluye los campos con problema", async () => {
    const r = aRespuesta(new EntradaInvalida({ celular: "Te faltan 2 dígitos del celular" }));
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: { campos?: unknown } }).error.campos).toEqual({
      celular: "Te faltan 2 dígitos del celular",
    });
  });

  it("avisa cuándo reintentar", () => {
    expect(aRespuesta(new DemasiadasPeticiones(30)).headers.get("Retry-After")).toBe("30");
  });

  it("no filtra detalles de errores inesperados", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = aRespuesta(new Error("relation perfiles does not exist; password=xyz"));
    const texto = await r.text();
    expect(r.status).toBe(500);
    expect(texto).not.toContain("perfiles");
    expect(texto).not.toContain("password");
  });
});
