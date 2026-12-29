import { expect, it } from "vitest";
import { cuantasVieronTuCv } from "./privacidad-textos";

it("dice cuántas empresas vieron el CV, en singular y plural", () => {
  expect([0, 1, 2].map(cuantasVieronTuCv)).toEqual([
    "Ninguna empresa vio tu CV esta semana.",
    "1 empresa vio tu CV esta semana.",
    "2 empresas vieron tu CV esta semana.",
  ]);
});
