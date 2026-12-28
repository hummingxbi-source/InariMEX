import { afterEach, describe, expect, it, vi } from "vitest";
import { entornoDePrueba } from "../../../server/nucleo/pruebas/apoyo";
import { loader } from "./salud-completa";

type Argumentos = Parameters<typeof loader>[0];

const pedir = (env: object = {}) =>
  loader({
    request: new Request("https://app.inarimex.test/api/salud/completa"),
    params: {},
    context: { cloudflare: { env: { ...entornoDePrueba, ...env } } },
  } as unknown as Argumentos);

const baseContesta = (cuerpo: unknown, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(cuerpo, { status })),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/salud/completa", () => {
  it("contesta 200 si la base responde y los correos corren", async () => {
    baseContesta(true);
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual({ ok: true, base: true, tareas: true });
  });

  it("contesta 503 si las tareas se detuvieron", async () => {
    baseContesta(false);
    const r = await pedir();
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, base: true, tareas: false });
  });

  it("contesta 503 si la base falla, sin decir por qué", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    baseContesta({ code: "XX000", message: "detalle interno" }, 500);
    const r = await pedir();
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, base: false, tareas: null });
  });

  it("tiene límite: cada vez pregunta a la base", async () => {
    baseContesta(true);
    const r = await pedir({ LIMITE_MEDICION: { limit: async () => ({ success: false }) } });
    expect(r.status).toBe(429);
  });
});
