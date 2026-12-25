import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioPostulaciones } from "./postulaciones";

/** El repositorio con una base que siempre contesta lo mismo a `postularme`. */
const repoQueResponde = (respuesta: { data: unknown; error: unknown }) =>
  crearRepositorioPostulaciones({} as Sesion, {}, {
    rpc: async () => respuesta,
  } as unknown as SupabaseClient);

describe("postularme: rechazos de la base", () => {
  it("con espera_para_volver lee la fecha del detalle (RN-17, D-130)", async () => {
    const repo = repoQueResponde({
      data: null,
      error: { code: "23514", hint: "espera_para_volver", details: "2027-01-07T16:30:00Z" },
    });
    expect(await repo.postularme("v1")).toEqual({
      ok: false,
      motivo: "espera_para_volver",
      desde: "2027-01-07T16:30:00Z",
    });
  });

  it("sin fecha en el detalle es un fallo, no una fecha inventada", async () => {
    const repo = repoQueResponde({
      data: null,
      error: { code: "23514", hint: "espera_para_volver", details: null },
    });
    await expect(repo.postularme("v1")).rejects.toThrow();
  });

  it("las demás pistas van solas y una desconocida se lanza", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await repoQueResponde({ data: null, error: { hint: "ya_postulado" } }).postularme("v1"),
    ).toEqual({ ok: false, motivo: "ya_postulado" });
    await expect(
      repoQueResponde({ data: null, error: { hint: "otra_cosa" } }).postularme("v1"),
    ).rejects.toThrow();
    callar.mockRestore();
  });
});
