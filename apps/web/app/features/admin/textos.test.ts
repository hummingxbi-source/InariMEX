import { describe, expect, it } from "vitest";
import { pasoElPlazo } from "./textos";

// Los mismos casos que supabase/tests/90_recordar_atrasos.test.sql. El 4 de enero de 2027 es lunes.
describe("pasoElPlazo", () => {
  it.each([
    ["lunes", "2027-01-04T15:00", "2027-01-05T15:00"],
    ["jueves", "2027-01-07T15:00", "2027-01-08T15:00"],
    ["viernes", "2027-01-08T15:00", "2027-01-11T15:00"],
    ["sábado", "2027-01-09T15:00", "2027-01-12T00:00"],
    ["domingo", "2027-01-10T23:59", "2027-01-12T00:00"],
  ])("lo que llega en %s", (_, desde, limite) => {
    const t = Date.parse(`${limite}:00-06:00`);
    expect(pasoElPlazo(`${desde}:00-06:00`, t)).toBe(true);
    expect(pasoElPlazo(`${desde}:00-06:00`, t - 1)).toBe(false);
  });
});
