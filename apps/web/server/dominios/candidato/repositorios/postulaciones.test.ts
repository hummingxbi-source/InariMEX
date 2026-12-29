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
    expect(await repo.postularme("v1", [])).toEqual({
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
    await expect(repo.postularme("v1", [])).rejects.toThrow();
  });

  it("falta_video es un rechazo esperado, y saber si hay video no enseña cuál (D-129)", async () => {
    const falta = repoQueResponde({ data: null, error: { hint: "falta_video" } });
    expect(await falta.postularme("v1", [])).toEqual({ ok: false, motivo: "falta_video" });
    expect(await repoQueResponde({ data: "a".repeat(32), error: null }).tieneVideo("p1")).toBe(
      true,
    );
    expect(await repoQueResponde({ data: null, error: null }).tieneVideo("p1")).toBe(false);
  });

  it("las demás pistas van solas y una desconocida se lanza", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await repoQueResponde({ data: null, error: { hint: "ya_postulado" } }).postularme("v1", []),
    ).toEqual({ ok: false, motivo: "ya_postulado" });
    await expect(
      repoQueResponde({ data: null, error: { hint: "otra_cosa" } }).postularme("v1", []),
    ).rejects.toThrow();
    callar.mockRestore();
  });
});

describe("preguntas de la empresa (RN-15)", () => {
  it("las respuestas van con los nombres de la base, y sin preguntas no se manda nada", async () => {
    const rpc = vi.fn(async () => ({ data: "p9", error: null }));
    const repo = crearRepositorioPostulaciones({} as Sesion, {}, {
      rpc,
    } as unknown as SupabaseClient);
    await repo.postularme("v1", [
      { preguntaId: "a", respuesta: true },
      { preguntaId: "b", respuesta: false },
    ]);
    await repo.postularme("v2", []);
    expect(rpc.mock.calls).toEqual([
      [
        "postularme",
        {
          p_vacante_id: "v1",
          p_respuestas: [
            { pregunta_id: "a", respuesta: true },
            { pregunta_id: "b", respuesta: false },
          ],
        },
      ],
      ["postularme", { p_vacante_id: "v2", p_respuestas: null }],
    ]);
  });

  it("nunca pide la respuesta que espera la empresa (D-041)", async () => {
    const filas = [{ id: "a", texto: "¿Tienes cédula?" }];
    const consulta = {
      select: vi.fn(() => consulta),
      eq: vi.fn(() => consulta),
      order: vi.fn(() => consulta),
      limit: vi.fn(async () => ({ data: filas, error: null })),
    };
    const cliente = { from: vi.fn(() => consulta) } as unknown as SupabaseClient;
    const repo = crearRepositorioPostulaciones({} as Sesion, {}, cliente);
    expect(await repo.preguntas("v1")).toEqual(filas);
    expect(consulta.select).toHaveBeenCalledExactlyOnceWith("id, texto");
    expect(consulta.eq).toHaveBeenCalledWith("vacante_id", "v1");
  });
});
