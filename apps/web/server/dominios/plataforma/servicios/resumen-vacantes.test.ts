import { expect, it, vi } from "vitest";
import { resumirATodos } from "./resumen-vacantes";

it("sigue hasta que ya no queda nadie", async () => {
  const resumir = vi.fn<() => Promise<number>>().mockResolvedValue(0);
  resumir.mockResolvedValueOnce(400).mockResolvedValueOnce(30);
  expect(await resumirATodos(resumir)).toBe(430);
  expect(resumir).toHaveBeenCalledTimes(3);
});

it("si no avanza, falla en lugar de repetirse sin fin", async () => {
  await expect(resumirATodos(async () => 1)).rejects.toThrow("no termina");
});
