import { describe, expect, it } from "vitest";
import { textoDeVencimiento } from "./Invitaciones";

describe("textoDeVencimiento (RF-116)", () => {
  // Mediodía del 26 de diciembre en el centro de México.
  const ahora = new Date("2026-12-26T18:00:00Z");

  it.each([
    ["2027-01-09T18:00:00Z", "Vence en 14 días"],
    ["2026-12-27T20:00:00Z", "Vence mañana"],
    ["2026-12-26T23:00:00Z", "Vence hoy"],
  ])("%s: %s", (vence, texto) => {
    expect(textoDeVencimiento(vence, ahora)).toBe(texto);
  });

  it("cuenta los días de México: a las 23:00 todavía es hoy aunque en UTC ya sea mañana", () => {
    expect(textoDeVencimiento("2026-12-27T05:00:00Z", ahora)).toBe("Vence hoy");
  });
});
