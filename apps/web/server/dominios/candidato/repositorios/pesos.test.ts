import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioPesos } from "./pesos";

const repo = (rpc: () => Promise<{ data: unknown; error: unknown }>) =>
  crearRepositorioPesos({} as Sesion, {}, { rpc } as unknown as SupabaseClient);

describe("pesos de la coincidencia (D-108)", () => {
  it("los lee de la base", async () => {
    const pesos = {
      zona: 5,
      turno: 40,
      sueldo: 20,
      habilidades: 20,
      experiencia: 10,
      escolaridad: 5,
    };
    const rpc = vi.fn(async () => ({ data: pesos, error: null }));
    expect(await repo(rpc).leer()).toEqual(pesos);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("pesos_coincidencia");
  });

  it("si la base falla no inventa unos: enseñaría un porcentaje distinto al de la empresa", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      repo(async () => ({ data: null, error: { code: "42501" } })).leer(),
    ).rejects.toThrow();
    callar.mockRestore();
  });
});
