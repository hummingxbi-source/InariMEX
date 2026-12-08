import { describe, expect, it } from "vitest";
import { ID_ANA, peticionConCookie, SECRETO, tokensDe } from "../pruebas/apoyo";
import {
  cookieDeCierre,
  cookieDeSesion,
  leerSesion,
  NOMBRE_COOKIE,
  necesitaRenovar,
  sesionDesdeTokens,
  VIDA_MAXIMA_SEGUNDOS,
} from "./sesion";

const AHORA = 1_800_000_000;

describe("sesionDesdeTokens", () => {
  it("toma usuario, rol y aal del token de Supabase", () => {
    const sesion = sesionDesdeTokens(
      tokensDe({ rol: "empresa", aal: "aal2", exp: AHORA + 3600 }),
      { recordar: false },
      AHORA,
    );
    expect(sesion).toMatchObject({
      usuarioId: ID_ANA,
      rol: "empresa",
      aal: "aal2",
      expiraEn: AHORA + 3600,
      creadaEn: AHORA,
    });
  });

  it("sin rol en app_metadata no hay sesión", () => {
    expect(sesionDesdeTokens(tokensDe({ exp: AHORA + 3600 }), { recordar: false })).toBeNull();
  });

  it("no acepta un rol inventado", () => {
    expect(
      sesionDesdeTokens(tokensDe({ rol: "superusuario", exp: AHORA + 3600 }), { recordar: false }),
    ).toBeNull();
  });

  it("no acepta un token mal formado", () => {
    const tokens = { access_token: "no-es-jwt", refresh_token: "x" };
    expect(sesionDesdeTokens(tokens, { recordar: false })).toBeNull();
  });
});

describe("cookie de sesión", () => {
  const sesion = sesionDesdeTokens(
    tokensDe({ rol: "candidato", exp: AHORA + 3600 }),
    { recordar: true },
    AHORA,
  );
  if (!sesion) throw new Error("sesión de prueba inválida");

  it("lleva los atributos de seguridad", async () => {
    const cookie = await cookieDeSesion(sesion, SECRETO, AHORA);
    expect(cookie.startsWith(`${NOMBRE_COOKIE}=v1.`)).toBe(true);
    for (const atributo of ["Path=/", "HttpOnly", "Secure", "SameSite=Lax"]) {
      expect(cookie).toContain(atributo);
    }
    expect(cookie).not.toContain("Domain=");
    expect(cookie).toContain(`Max-Age=${VIDA_MAXIMA_SEGUNDOS}`);
  });

  it("los tokens no viajan en claro", async () => {
    const cookie = await cookieDeSesion(sesion, SECRETO, AHORA);
    expect(cookie).not.toContain(sesion.tokenAcceso);
    expect(cookie).not.toContain("renovacion-de-prueba");
  });

  it("sin 'Recordarme' es cookie de sesión del navegador", async () => {
    const cookie = await cookieDeSesion({ ...sesion, recordar: false }, SECRETO, AHORA);
    expect(cookie).not.toContain("Max-Age");
  });

  it("se lee de vuelta igual", async () => {
    const peticion = peticionConCookie(await cookieDeSesion(sesion, SECRETO, AHORA));
    expect(await leerSesion(peticion, SECRETO, AHORA)).toEqual(sesion);
  });

  it("vence a los 30 días aunque se haya renovado", async () => {
    const peticion = peticionConCookie(await cookieDeSesion(sesion, SECRETO, AHORA));
    expect(await leerSesion(peticion, SECRETO, AHORA + VIDA_MAXIMA_SEGUNDOS + 1)).toBeNull();
  });

  it("sin cookie o con cookie ajena no hay sesión", async () => {
    expect(await leerSesion(new Request("https://x.test/"), SECRETO)).toBeNull();
    const ajena = new Request("https://x.test/", {
      headers: { Cookie: `${NOMBRE_COOKIE}=v1.inventada.basura; otra=1` },
    });
    expect(await leerSesion(ajena, SECRETO)).toBeNull();
  });

  it("la cookie de cierre la borra", () => {
    expect(cookieDeCierre()).toContain("Max-Age=0");
  });

  it("pide renovar cuando falta menos de un minuto", () => {
    expect(necesitaRenovar(sesion, AHORA + 3600 - 30)).toBe(true);
    expect(necesitaRenovar(sesion, AHORA + 60)).toBe(false);
  });
});
