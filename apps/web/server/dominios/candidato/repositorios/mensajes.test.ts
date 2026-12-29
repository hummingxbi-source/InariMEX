import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioMensajesDelCandidato } from "./mensajes";

/** Una consulta que contesta lo mismo sin importar los filtros, y los anota. */
function repoCon(respuesta: { data?: unknown; count?: number; error: unknown }) {
  const filtros: unknown[][] = [];
  const consulta: Record<string, unknown> = {
    // biome-ignore lint/suspicious/noThenProperty: así se esperan las consultas de Supabase
    then: (seguir: (r: unknown) => unknown) => Promise.resolve(respuesta).then(seguir),
  };
  for (const f of ["select", "eq", "is", "order", "limit"]) {
    consulta[f] = (...args: unknown[]) => {
      filtros.push([f, ...args]);
      return consulta;
    };
  }
  const rpc = vi.fn(async (_nombre: string, _datos: object) => respuesta);
  const cliente = { from: () => consulta, rpc } as unknown as SupabaseClient;
  return { rpc, filtros, repo: crearRepositorioMensajesDelCandidato({} as Sesion, {}, cliente) };
}

const fila = (cambios: object) => ({
  id: "m",
  postulacion_id: "p1",
  autor_rol: "empresa",
  texto: "Hola",
  alerta_contacto: false,
  leido_candidato_en: "2026-12-28T10:00:00Z",
  creado_en: "2026-12-28T09:00:00Z",
  ...cambios,
});

describe("mensajes del candidato, desde la base (D-183)", () => {
  it("el hilo sale del más viejo al más nuevo; el suyo nunca está sin leer", async () => {
    const { repo } = repoCon({
      data: [
        fila({ id: "m3", autor_rol: "candidato", leido_candidato_en: null }),
        fila({ id: "m2", leido_candidato_en: null, alerta_contacto: true }),
        fila({ id: "m1" }),
      ],
      error: null,
    });
    const hilo = await repo.hilo("p1");
    expect(hilo.map((m) => [m.id, m.mio, m.sinLeer, m.alertaContacto])).toEqual([
      ["m1", false, false, false],
      ["m2", false, true, true],
      ["m3", true, false, false],
    ]);
  });

  it("no pide qué persona de la empresa escribió", async () => {
    const { repo, filtros } = repoCon({ data: [], error: null });
    await repo.hilo("p1");
    expect(JSON.stringify(filtros)).not.toContain("autor_id");
  });

  it("resume cada hilo: el último texto y si queda algo sin leer", async () => {
    const { repo } = repoCon({
      data: [
        fila({ texto: "Lo último" }),
        fila({ texto: "Antes", leido_candidato_en: null }),
        fila({ postulacion_id: "p2", texto: "Otra" }),
      ],
      error: null,
    });
    const hilos = await repo.resumen();
    expect(hilos.get("p1")).toMatchObject({ texto: "Lo último", sinLeer: true });
    expect(hilos.get("p2")).toMatchObject({ texto: "Otra", sinLeer: false });
  });

  it("cuenta los que faltan por leer", async () => {
    expect(await repoCon({ count: 3, error: null }).repo.sinLeer()).toBe(3);
  });

  it("un hilo cerrado o ajeno se devuelve; otro fallo se lanza sin detalles", async () => {
    const con = (hint: string) => repoCon({ error: { code: "23514", hint } }).repo;
    expect(await con("hilo_cerrado").enviar("p1", "Hola")).toEqual({
      ok: false,
      motivo: "hilo_cerrado",
    });
    expect(await con("sin_permiso").enviar("p1", "Hola")).toEqual({
      ok: false,
      motivo: "sin_permiso",
    });
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(con("otra").enviar("p1", "Hola")).rejects.toThrow("Falló enviar_mensaje");
    callar.mockRestore();
  });
});
