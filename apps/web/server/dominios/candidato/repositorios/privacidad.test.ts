import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioPrivacidad } from "./privacidad";

function repoQueContesta(respuesta: { data?: unknown; error?: unknown }) {
  const rpc = vi.fn(async () => ({ data: null, error: null, ...respuesta }));
  const cliente = { rpc } as unknown as SupabaseClient;
  return { rpc, repo: crearRepositorioPrivacidad({} as Sesion, {}, cliente) };
}

describe("privacidad: empresas", () => {
  it("de cada empresa solo pasa su id, nombre y municipio", async () => {
    const fila = { id: "o1", nombre: "Hospital Ficticio", municipio: "Metepec" };
    const { repo, rpc } = repoQueContesta({ data: [{ ...fila, rfc: "XXX010101000" }] });
    expect(await repo.buscarEmpresas("hospital")).toEqual([fila]);
    expect(await repo.ocultas()).toEqual([fila]);
    expect(rpc).toHaveBeenCalledWith("buscar_empresas_para_ocultar", { p_texto: "hospital" });
  });

  it("ocultar explica por qué no se pudo", async () => {
    expect(await repoQueContesta({}).repo.ocultarA("o1")).toBe("hecho");
    for (const hint of ["no_existe", "demasiadas"]) {
      expect(await repoQueContesta({ error: { hint } }).repo.ocultarA("o1")).toBe(hint);
    }
  });

  it("cualquier otro fallo se lanza, sin datos en el registro", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = { code: "42501", hint: "sin_permiso" };
    await expect(repoQueContesta({ error }).repo.ocultarA("o1")).rejects.toThrow();
    await expect(repoQueContesta({ error }).repo.ocultas()).rejects.toThrow();
    expect(JSON.stringify(registro.mock.calls)).not.toContain("o1");
    registro.mockRestore();
  });
});

describe("privacidad: cuántas lo vieron y ¿sigues buscando?", () => {
  it("lee el número y la pregunta", async () => {
    expect(await repoQueContesta({ data: 2 }).repo.cuantasLoVieron()).toBe(2);
    expect(await repoQueContesta({ data: null }).repo.pregunta()).toBeNull();
    expect(await repoQueContesta({ data: "oculto" }).repo.pregunta()).toBe("oculto");
    await expect(repoQueContesta({ data: "otra" }).repo.pregunta()).rejects.toThrow();
  });

  it("contesta con sí o no", async () => {
    const { repo, rpc } = repoQueContesta({});
    await repo.responderSiBusca(false);
    expect(rpc).toHaveBeenCalledWith("responder_si_busco", { p_sigo: false });
  });
});
