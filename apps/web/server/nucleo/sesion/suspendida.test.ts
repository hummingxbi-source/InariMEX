import { describe, expect, it, vi } from "vitest";
import { entornoDePrueba, SECRETO, tokensDe } from "../pruebas/apoyo";
import { cookieDeSesion, sesionDesdeTokens } from "./sesion";
import { cerrarSiEstaSuspendida } from "./suspendida";

async function peticion(ruta: string, conSesion = true) {
  const tokens = tokensDe({ rol: "candidato", exp: Math.floor(Date.now() / 1000) + 3600 });
  const sesion = sesionDesdeTokens(tokens, { recordar: false });
  if (!sesion) throw new Error("sesión de prueba inválida");
  const Cookie = (await cookieDeSesion(sesion, SECRETO)).split(";")[0] ?? "";
  return new Request(`https://app.inarimex.test${ruta}`, conSesion ? { headers: { Cookie } } : {});
}
const mala = () => new Response("Algo salió mal", { status: 500 });
const correr = (pedida: Request, respuesta: Response, esta = vi.fn(async () => true)) =>
  cerrarSiEstaSuspendida(pedida, respuesta, entornoDePrueba, esta);

describe("cerrarSiEstaSuspendida", () => {
  it("cierra la sesión y manda a entrar", async () => {
    const r = await correr(await peticion("/candidato"), mala());
    expect(r.status).toBe(303);
    expect(r.headers.get("Location")).toBe("/entrar");
    expect(r.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });

  it("en una navegación dentro de la app solo cierra la sesión", async () => {
    const r = await correr(await peticion("/candidato/vacantes.data"), mala());
    expect(r.status).toBe(500);
    expect(await r.text()).toBe("Algo salió mal");
    expect(r.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });

  it("no pregunta si la respuesta salió bien o no hay sesión", async () => {
    const esta = vi.fn(async () => true);
    const bien = new Response("ok");
    expect(await correr(await peticion("/candidato"), bien, esta)).toBe(bien);
    const falla = mala();
    expect(await correr(await peticion("/", false), falla, esta)).toBe(falla);
    expect(esta).not.toHaveBeenCalled();
  });

  it("deja el error como está si la cuenta sigue activa o no se pudo preguntar", async () => {
    const falla = mala();
    const pedida = await peticion("/candidato");
    expect(
      await correr(
        pedida,
        falla,
        vi.fn(async () => false),
      ),
    ).toBe(falla);
    const roto = vi.fn(async () => Promise.reject(new Error("red")));
    expect(await correr(pedida, falla, roto)).toBe(falla);
  });
});
