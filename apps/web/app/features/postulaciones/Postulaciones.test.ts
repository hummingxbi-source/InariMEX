import { describe, expect, it } from "vitest";
import { textoDeEspera } from "./Postulaciones";

describe("textoDeEspera (RN-17, D-130)", () => {
  it("dice el día y la hora del centro de México", () => {
    expect(textoDeEspera("2027-01-07T16:30:00Z")).toBe(
      "Podrás volver a postularte el jueves 7 a las 10:30 a.m.",
    );
  });

  it("de noche en UTC todavía es el día anterior en México", () => {
    expect(textoDeEspera("2027-01-08T04:05:00Z")).toBe(
      "Podrás volver a postularte el jueves 7 a las 10:05 p.m.",
    );
  });

  it("redondea al minuto que sigue, para no mandarla antes de tiempo", () => {
    expect(textoDeEspera("2027-01-07T16:29:01Z")).toContain("a las 10:30 a.m.");
  });

  it("a la una va en singular", () => {
    expect(textoDeEspera("2027-01-07T19:00:00Z")).toContain("a la 1:00 p.m.");
  });
});
