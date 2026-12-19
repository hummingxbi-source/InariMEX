import { describe, expect, it, vi } from "vitest";
import { DemasiadasPeticiones } from "./errores";
import { crearLimite, huella } from "./limites";

describe("crearLimite", () => {
  it("deja pasar mientras haya cupo y usa el prefijo", async () => {
    const limit = vi.fn(async () => ({ success: true }));
    await crearLimite({ limit }, "acceso")("ip:1");
    expect(limit).toHaveBeenCalledWith({ key: "acceso:ip:1" });
  });

  it("responde 429 al pasarse", async () => {
    const limitar = crearLimite({ limit: async () => ({ success: false }) }, "acceso");
    await expect(limitar("ip:1")).rejects.toBeInstanceOf(DemasiadasPeticiones);
  });
});

describe("huella", () => {
  it("es estable y no contiene el texto original", async () => {
    const a = await huella("ana@correo.test");
    expect(a).toBe(await huella("ana@correo.test"));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain("ana");
  });
});
