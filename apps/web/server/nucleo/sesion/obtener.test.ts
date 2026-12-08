import { describe, expect, it, vi } from "vitest";
import { entornoDePrueba, ID_BETO, peticionConCookie, SECRETO, tokensDe } from "../pruebas/apoyo";
import { obtenerSesion } from "./obtener";
import { cookieDeSesion, NOMBRE_COOKIE, sesionDesdeTokens } from "./sesion";

const AHORA = 1_800_000_000;

async function peticionCon(exp: number) {
  const sesion = sesionDesdeTokens(tokensDe({ rol: "candidato", exp }), { recordar: true }, AHORA);
  if (!sesion) throw new Error("sesión de prueba inválida");
  return peticionConCookie(await cookieDeSesion(sesion, SECRETO, AHORA));
}

describe("obtenerSesion", () => {
  it("sin cookie no hay sesión ni Set-Cookie", async () => {
    const renovar = vi.fn();
    const r = await obtenerSesion(new Request("https://x.test/"), entornoDePrueba, renovar, AHORA);
    expect(r).toEqual({ sesion: null, setCookie: null });
    expect(renovar).not.toHaveBeenCalled();
  });

  it("con cookie dañada cierra la sesión", async () => {
    const peticion = new Request("https://x.test/", {
      headers: { Cookie: `${NOMBRE_COOKIE}=v1.dañada.x` },
    });
    const r = await obtenerSesion(peticion, entornoDePrueba, vi.fn(), AHORA);
    expect(r.sesion).toBeNull();
    expect(r.setCookie).toContain("Max-Age=0");
  });

  it("con token vigente no renueva", async () => {
    const renovar = vi.fn();
    const r = await obtenerSesion(await peticionCon(AHORA + 3600), entornoDePrueba, renovar, AHORA);
    expect(r.sesion?.rol).toBe("candidato");
    expect(r.setCookie).toBeNull();
    expect(renovar).not.toHaveBeenCalled();
  });

  it("renueva el token por vencer y conserva el inicio de la sesión", async () => {
    const renovar = vi.fn(async () => tokensDe({ rol: "candidato", exp: AHORA + 3600 }));
    const r = await obtenerSesion(await peticionCon(AHORA + 10), entornoDePrueba, renovar, AHORA);
    expect(renovar).toHaveBeenCalledWith("renovacion-de-prueba", entornoDePrueba);
    expect(r.sesion?.expiraEn).toBe(AHORA + 3600);
    expect(r.sesion?.creadaEn).toBe(AHORA);
    expect(r.setCookie).toContain(`${NOMBRE_COOKIE}=v1.`);
  });

  it("si la renovación falla, cierra la sesión", async () => {
    const r = await obtenerSesion(
      await peticionCon(AHORA + 10),
      entornoDePrueba,
      async () => null,
      AHORA,
    );
    expect(r.sesion).toBeNull();
    expect(r.setCookie).toContain("Max-Age=0");
  });

  it("si la renovación devuelve a otro usuario, cierra la sesión", async () => {
    const renovar = async () => tokensDe({ id: ID_BETO, rol: "candidato", exp: AHORA + 3600 });
    const r = await obtenerSesion(await peticionCon(AHORA + 10), entornoDePrueba, renovar, AHORA);
    expect(r.sesion).toBeNull();
  });
});
