import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioVacanteAbierta } from "./vacante-abierta";

const sesion = { usuarioId: "ana" } as Sesion;

describe("al abrir una vacante (D-136)", () => {
  it("la vista va a nombre de quien tiene la sesión", async () => {
    const insert = vi.fn(async () => ({ error: null }));
    const cliente = { from: () => ({ insert }) } as unknown as SupabaseClient;
    await crearRepositorioVacanteAbierta(sesion, {}, cliente).anotarVista("v1");
    expect(insert).toHaveBeenCalledExactlyOnceWith({ vacante_id: "v1", candidato_id: "ana" });
  });

  it.each(["23505", "42501", "23503"])("si no se cuenta (%s) no es un error", async (code) => {
    const cliente = {
      from: () => ({ insert: async () => ({ error: { code } }) }),
    } as unknown as SupabaseClient;
    await expect(
      crearRepositorioVacanteAbierta(sesion, {}, cliente).anotarVista("v1"),
    ).resolves.toBeUndefined();
  });

  it("cualquier otro fallo sí se lanza", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    const cliente = {
      from: () => ({ insert: async () => ({ error: { code: "08006" } }) }),
      rpc: async () => ({ data: null, error: { code: "08006" } }),
    } as unknown as SupabaseClient;
    const repo = crearRepositorioVacanteAbierta(sesion, {}, cliente);
    await expect(repo.anotarVista("v1")).rejects.toThrow();
    await expect(repo.enPausa("v1")).rejects.toThrow();
    callar.mockRestore();
  });

  it.each([
    [true, true],
    [false, false],
    [null, false],
  ])("en pausa: la base dice %s", async (data, esperado) => {
    const rpc = vi.fn(async () => ({ data, error: null }));
    const cliente = { rpc } as unknown as SupabaseClient;
    expect(await crearRepositorioVacanteAbierta(sesion, {}, cliente).enPausa("v1")).toBe(esperado);
    expect(rpc).toHaveBeenCalledWith("vacante_en_pausa", { p_vacante_id: "v1" });
  });
});
