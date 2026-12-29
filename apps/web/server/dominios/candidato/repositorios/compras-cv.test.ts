import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioComprasCv } from "./compras-cv";

function repoCon(respuesta: { data?: unknown; error: unknown }) {
  const rpc = vi.fn(async (_nombre: string, _datos?: object) => respuesta);
  const tabla: Record<string, unknown> = {};
  for (const paso of ["select", "eq", "order"]) tabla[paso] = () => tabla;
  tabla.limit = async () => respuesta;
  tabla.maybeSingle = async () => respuesta;
  const cliente = { rpc, from: () => tabla } as unknown as SupabaseClient;
  return { rpc, repo: crearRepositorioComprasCv({} as Sesion, {}, cliente) };
}

const VERSION = {
  huella: "ab",
  diseno: "clasico" as const,
  contenido: { nombre: "Ana" } as never,
  foto: null,
};

describe("compras del CV, desde la base (D-185)", () => {
  it("traduce la fila", async () => {
    const fila = {
      id: "c1",
      estado: "pagada",
      origen: "pago",
      monto_centavos: 4900,
      pagada_en: "2027-01-12T18:00:00+00:00",
      vigente_hasta: "2027-02-11T18:00:00+00:00",
      creado_en: "2027-01-12T17:59:00+00:00",
      cv_versiones: { huella: "ab", diseno: "moderno" },
    };
    expect(await repoCon({ data: [fila], error: null }).repo.listar()).toEqual([
      {
        id: "c1",
        estado: "pagada",
        origen: "pago",
        montoCentavos: 4900,
        pagadaEn: "2027-01-12T18:00:00+00:00",
        vigenteHasta: "2027-02-11T18:00:00+00:00",
        creadaEn: "2027-01-12T17:59:00+00:00",
        huella: "ab",
        diseno: "moderno",
      },
    ]);
  });

  it("compra sin decir quién es", async () => {
    const { repo, rpc } = repoCon({ data: "c1", error: null });
    expect(await repo.comprar(VERSION, 4900)).toEqual({ ok: true, id: "c1" });
    expect(rpc).toHaveBeenCalledWith("comprar_cv", {
      p_diseno: "clasico",
      p_contenido: { nombre: "Ana" },
      p_foto: null,
      p_huella: "ab",
      p_centavos: 4900,
    });
  });

  it.each(["sin_permiso", "precio_cambio", "demasiadas"])("explica %s", async (hint) => {
    const { repo } = repoCon({ error: { code: "23514", hint } });
    expect(await repo.comprar(VERSION, 4900)).toEqual({ ok: false, motivo: hint });
  });

  it("un error inesperado no enseña el detalle", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { repo } = repoCon({ error: { code: "XX000", message: "secreto" } });
    await expect(repo.comprar(VERSION, 4900)).rejects.toThrow("Falló comprar_cv");
    await expect(repo.precio()).rejects.toThrow("Falló precio_del_cv");
    await expect(repo.leer("c1")).rejects.toThrow("Falló leer_compra_cv");
    await expect(repo.simularPago("c1", "pagada")).rejects.toThrow("Falló simular_pago_cv");
  });
});
