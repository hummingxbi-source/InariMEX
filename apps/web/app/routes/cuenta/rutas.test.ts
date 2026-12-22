import { describe, expect, it } from "vitest";
import { cookieDeSesion, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { action, loader } from "./borrar";

// Quién llega a borrar su cuenta y qué se rechaza. Ninguna de estas pruebas llega a la base.

const ORIGEN = "https://app.inarimex.test";
const EXP = Math.floor(Date.now() / 1000) + 3600;

async function argumentos(rol?: "candidato" | "admin", cuerpo?: object, origen = ORIGEN) {
  const encabezados = new Headers(cuerpo ? { Origin: origen } : {});
  if (rol) {
    const sesion = sesionDesdeTokens(tokensDe({ rol, exp: EXP }), { recordar: false });
    if (!sesion) throw new Error("sesión de prueba inválida");
    const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
    encabezados.set("Cookie", par ?? "");
  }
  return {
    request: new Request(`${ORIGEN}/cuenta/borrar`, {
      method: cuerpo ? "POST" : "GET",
      headers: encabezados,
      ...(cuerpo ? { body: new URLSearchParams({ ...cuerpo }) } : {}),
    }),
    params: {},
    context: { cloudflare: { env: entornoDePrueba } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any;
}

describe("/cuenta/borrar", () => {
  it.each([
    ["sin sesión", undefined, "/entrar?siguiente=%2Fcuenta%2Fborrar"],
    ["un administrador", "admin" as const, "/admin"],
  ])("%s no entra", async (_, rol, destino) => {
    const r = await loader(await argumentos(rol)).catch((e: unknown) => e);
    expect((r as Response).headers.get("Location")).toBe(destino);
  });

  it("rechaza lo que viene de otro sitio", async () => {
    const cuerpo = { contrasena: "x", confirmo: "on" };
    const r = await action(await argumentos("candidato", cuerpo, "https://malo.test"));
    expect(r).toMatchObject({ init: { status: 403 } });
  });

  it("sin contraseña ni confirmación no borra", async () => {
    const r = await action(await argumentos("candidato", { contrasena: "" }));
    expect(r).toMatchObject({
      data: { campos: { contrasena: expect.any(String), confirmo: expect.any(String) } },
      init: { status: 400 },
    });
  });
});
