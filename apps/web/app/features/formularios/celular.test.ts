import { describe, expect, it } from "vitest";
import { cursorTrasDigitos, formatoCelular } from "./celular";

describe("formato del celular mientras se escribe", () => {
  it.each([
    ["5", "5"],
    ["551", "55 1"],
    ["5512345", "55 1234 5"],
    ["5512345678", "55 1234 5678"],
    ["7221234567", "722 123 4567"],
    ["+52 55 1234 5678", "55 1234 5678"],
    ["55-1234-5678 ext 9", "55 1234 5678"],
    ["abc", ""],
  ])("%s → %s", (entra, sale) => {
    expect(formatoCelular(entra)).toBe(sale);
  });

  it("el cursor no salta al corregir un dígito de en medio", () => {
    expect(cursorTrasDigitos("55 1234 5678", 4)).toBe(5);
    expect(cursorTrasDigitos("55 1234 5678", 0)).toBe(0);
    expect(cursorTrasDigitos("55 12", 9)).toBe(5);
  });
});
