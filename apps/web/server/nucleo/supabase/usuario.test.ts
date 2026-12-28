import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { conConexion } from "../conexion";
import { entornoDePrueba } from "../pruebas/apoyo";
import { clienteDeAuth } from "./usuario";

const SECRETA = "sb_secret_de-prueba-1";
const llamada = vi.fn<typeof fetch>();
const persona = (ip?: string) =>
  new Request("https://app.inarimex.test/entrar", {
    headers: ip ? { "CF-Connecting-IP": ip } : {},
  });
const entrar = (env: object) =>
  clienteDeAuth(env).auth.signInWithPassword({ email: "ana@prueba.test", password: "x" });
const encabezados = (vez = 0) => new Headers(llamada.mock.calls[vez]?.[1]?.headers);

beforeEach(() => {
  llamada.mockReset().mockImplementation(async () => Response.json({}, { status: 400 }));
  vi.stubGlobal("fetch", llamada);
});
afterEach(() => vi.unstubAllGlobals());

describe("clienteDeAuth", () => {
  const conSecreta = { ...entornoDePrueba, SUPABASE_LLAVE_SERVICIO: SECRETA };

  it("manda la conexión de cada persona, sin mezclarlas", async () => {
    await Promise.all(
      ["203.0.113.1", "203.0.113.2"].map((ip) =>
        conConexion(persona(ip), async () => {
          await Promise.resolve();
          await entrar(conSecreta);
        }),
      ),
    );
    const vistas = [0, 1].map((n) => encabezados(n).get("Sb-Forwarded-For"));
    expect(vistas.toSorted()).toEqual(["203.0.113.1", "203.0.113.2"]);
    expect(encabezados().get("apikey")).toBe(SECRETA);
  });

  it.each([
    ["fuera de una petición", conSecreta, null],
    ["sin conexión conocida", conSecreta, persona()],
    ["con una llave de las anteriores", entornoDePrueba, persona("203.0.113.1")],
  ])("%s usa la llave pública", async (_, env, request) => {
    await (request ? conConexion(request, () => entrar(env)) : entrar(env));
    expect(encabezados().get("apikey")).toBe(entornoDePrueba.SUPABASE_LLAVE_PUBLICA);
    expect(encabezados().has("Sb-Forwarded-For")).toBe(false);
  });

  it("no deja leer tablas", () => {
    conConexion(persona("203.0.113.1"), () =>
      expect(Object.keys(clienteDeAuth(conSecreta))).toEqual(["auth"]),
    );
  });
});
