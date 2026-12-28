import { describe, expect, it, vi } from "vitest";
import { frenarSiSePasa } from "./limite-persona";
import { entornoDePrueba, ID_ANA, SECRETO, tokensDe } from "./pruebas/apoyo";
import { cookieDeSesion, sesionDesdeTokens } from "./sesion/sesion";

const URL_APP = "https://app.inarimex.test";

async function cookie() {
  const ahora = Math.floor(Date.now() / 1000);
  const tokens = tokensDe({ rol: "candidato", exp: ahora + 3600 });
  const sesion = sesionDesdeTokens(tokens, { recordar: false });
  if (!sesion) throw new Error("sesión de prueba inválida");
  return (await cookieDeSesion(sesion, SECRETO)).split(";")[0] ?? "";
}

function entorno(success = true) {
  const lecturas = vi.fn(async (_: { key: string }) => ({ success }));
  const envios = vi.fn(async (_: { key: string }) => ({ success }));
  const env = {
    ...entornoDePrueba,
    LIMITE_LECTURAS: { limit: lecturas },
    LIMITE_ENVIOS: { limit: envios },
  };
  return { env, lecturas, envios };
}

const pedir = async (init: RequestInit = {}, conSesion = true) =>
  new Request(`${URL_APP}/candidato`, {
    ...init,
    headers: { ...(conSesion ? { Cookie: await cookie() } : {}), ...init.headers },
  });

describe("tope por persona", () => {
  it("cuenta las lecturas por persona, no por conexión", async () => {
    const { env, lecturas, envios } = entorno();
    const peticion = await pedir({ headers: { "CF-Connecting-IP": "198.18.0.1" } });
    expect(await frenarSiSePasa(peticion, env)).toBeNull();
    expect(lecturas).toHaveBeenCalledWith({ key: `lecturas:${ID_ANA}` });
    expect(envios).not.toHaveBeenCalled();
  });

  it("cuenta aparte lo que manda", async () => {
    const { env, lecturas, envios } = entorno();
    await frenarSiSePasa(await pedir({ method: "POST", headers: { Origin: URL_APP } }), env);
    expect(envios).toHaveBeenCalledWith({ key: `envios:${ID_ANA}` });
    expect(lecturas).not.toHaveBeenCalled();
  });

  it("otro sitio no puede gastar los envíos de alguien", async () => {
    const { env, envios } = entorno();
    const ajena = await pedir({ method: "POST", headers: { Origin: "https://otro.test" } });
    await frenarSiSePasa(ajena, env);
    expect(envios).not.toHaveBeenCalled();
  });

  it("sin sesión, o con una cookie inventada, no cuenta", async () => {
    const { env, lecturas } = entorno(false);
    expect(await frenarSiSePasa(await pedir({}, false), env)).toBeNull();
    const inventada = await pedir({ headers: { Cookie: "__Host-sesion=v1.x.y" } }, false);
    expect(await frenarSiSePasa(inventada, env)).toBeNull();
    expect(lecturas).not.toHaveBeenCalled();
  });

  it("al pasarse contesta 429 con una página, o con texto si la app pide datos", async () => {
    const { env } = entorno(false);
    const pagina = await frenarSiSePasa(await pedir({ headers: { Accept: "text/html" } }), env);
    expect(pagina?.status).toBe(429);
    expect(pagina?.headers.get("Retry-After")).toBe("60");
    expect(await pagina?.text()).toContain("<h1>Espera un minuto</h1>");

    const datos = await frenarSiSePasa(await pedir(), env);
    expect(datos?.status).toBe(429);
    expect(datos?.headers.get("Content-Type")).toContain("text/plain");
    // Con este encabezado React Router intentaría leerlo como datos de la pantalla.
    expect(datos?.headers.has("X-Remix-Response")).toBe(false);
  });

  it("si el límite falla, la app sigue", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    const { env, lecturas } = entorno();
    lecturas.mockRejectedValueOnce(new Error("sin servicio"));
    expect(await frenarSiSePasa(await pedir(), env)).toBeNull();
    // Le falta una variable: /api/salud tiene que poder contestar.
    expect(await frenarSiSePasa(await pedir(), {})).toBeNull();
    expect(consola).toHaveBeenCalledTimes(2);
    expect(await frenarSiSePasa(await pedir({}, false), {})).toBeNull();
    expect(consola).toHaveBeenCalledTimes(2);
    consola.mockRestore();
  });
});
