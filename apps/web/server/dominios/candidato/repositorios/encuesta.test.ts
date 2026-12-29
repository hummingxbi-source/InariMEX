import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioEncuesta } from "./encuesta";

function repoQueContesta(respuesta: { data?: unknown; error?: unknown }) {
  const rpc = vi.fn(async () => ({ data: null, error: null, ...respuesta }));
  const cliente = { rpc } as unknown as SupabaseClient;
  return { rpc, repo: crearRepositorioEncuesta({} as Sesion, {}, cliente) };
}

const bien = {
  seHizo: "si",
  comoSeAcordo: true,
  comoSeAnuncio: "si",
  conRespeto: "si",
  pidieronDinero: false,
  seSintioSeguro: true,
} as const;

describe("la encuesta después de la entrevista, desde la base (D-193)", () => {
  it("traduce lo que falta contestar, sin columnas de más", async () => {
    const fila = {
      postulacion_id: "p1",
      vacante_id: "v1",
      titulo: "Enfermera",
      empresa: "Clínica Ficticia",
      inicia_en: "2027-02-02T16:00:00+00:00",
      cual: "entrevista",
      organizacion_id: "o1",
    };
    const { repo, rpc } = repoQueContesta({ data: [fila] });
    expect(await repo.pendientes()).toEqual([
      {
        postulacionId: "p1",
        vacanteId: "v1",
        titulo: "Enfermera",
        empresaNombre: "Clínica Ficticia",
        iniciaEn: "2027-02-02T16:00:00+00:00",
        cual: "entrevista",
      },
    ]);
    expect(rpc).toHaveBeenCalledWith("mis_encuestas", { p_postulacion_id: null });
    await repo.pendientes("p1");
    expect(rpc).toHaveBeenLastCalledWith("mis_encuestas", { p_postulacion_id: "p1" });
  });

  it("si la entrevista no se hizo, no manda lo demás", async () => {
    const { repo, rpc } = repoQueContesta({ data: false });
    expect(await repo.contestar("p1", { seHizo: "no_fui" })).toBe("guardado");
    expect(rpc).toHaveBeenCalledWith("contestar_encuesta", {
      p_postulacion_id: "p1",
      p_se_hizo: "no_fui",
    });
  });

  it("dice si le llegó al administrador y si ya no se podía", async () => {
    expect(await repoQueContesta({ data: true }).repo.contestar("p1", bien)).toBe("avisado");
    const cerrada = repoQueContesta({ error: { hint: "no_disponible" } }).repo;
    expect(await cerrada.contestar("p1", bien)).toBe("no_disponible");
    expect(await cerrada.contestarSiRespondieron("p1", true)).toBe("no_disponible");
    expect(await repoQueContesta({}).repo.contestarSiRespondieron("p1", true)).toBe("guardado");
  });

  it("cualquier otro fallo se lanza, sin lo que contestó en el registro", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const { repo } = repoQueContesta({ error: { code: "42501", hint: "sin_permiso" } });
    await expect(repo.contestar("p1", bien)).rejects.toThrow();
    await expect(repo.contestarSiRespondieron("p1", false)).rejects.toThrow();
    await expect(repo.pendientes()).rejects.toThrow();
    expect(JSON.stringify(registro.mock.calls)).not.toMatch(/p1|cambio_algo|pidieron_dinero/);
    registro.mockRestore();
  });
});
