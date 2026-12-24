import { describe, expect, it, vi } from "vitest";
import { anotarRebote } from "./rebotes";

const datos = { email_id: "e-1", to: ["ana@prueba.test"] };

describe("anotarRebote", () => {
  it.each([
    ["email.bounced", { bounce: { type: "Permanent" } }, "rebote"],
    ["email.suppressed", {}, "rebote"],
    ["email.complained", {}, "queja"],
  ])("%s deja de escribirle", async (type, extra, motivo) => {
    const rebotado = vi.fn(async () => {});
    expect(await anotarRebote({ rebotado }, { type, data: { ...datos, ...extra } })).toBe(motivo);
    expect(rebotado).toHaveBeenCalledWith("e-1", "ana@prueba.test", motivo);
  });

  it.each([
    [
      "un buzón lleno",
      { type: "email.bounced", data: { ...datos, bounce: { type: "Transient" } } },
    ],
    ["un correo entregado", { type: "email.delivered", data: datos }],
    ["algo que no se entiende", { type: "email.bounced", data: {} }],
    ["nada", null],
  ])("%s no cuenta", async (_, evento) => {
    const rebotado = vi.fn(async () => {});
    expect(await anotarRebote({ rebotado }, evento)).toBeNull();
    expect(rebotado).not.toHaveBeenCalled();
  });
});
