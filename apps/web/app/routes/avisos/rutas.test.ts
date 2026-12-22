import { describe, expect, it } from "vitest";
import { cookieDeSesion, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { action as accionBaja, loader as cargarBaja } from "./baja";
import { action as accionPreferencias, loader as cargarPreferencias } from "./preferencias";

// Quién pasa a /avisos y qué acepta el enlace de baja. Ninguna llega a la base.

const ORIGEN = "https://app.inarimex.test";
const EXP = Math.floor(Date.now() / 1000) + 3600;

async function argumentos({
  rol,
  origen,
  llave,
}: {
  rol?: "candidato" | "empresa" | "admin";
  origen?: string;
  llave?: string;
}) {
  const encabezados = new Headers();
  if (rol) {
    const sesion = sesionDesdeTokens(tokensDe({ rol, exp: EXP }), { recordar: false });
    if (!sesion) throw new Error("sesión de prueba inválida");
    const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
    encabezados.set("Cookie", par ?? "");
  }
  if (origen) encabezados.set("Origin", origen);
  return {
    request: new Request(`${ORIGEN}/avisos`, {
      method: origen ? "POST" : "GET",
      headers: encabezados,
      ...(origen ? { body: new URLSearchParams({ frecuencia: "a veces" }) } : {}),
    }),
    params: { llave },
    context: { cloudflare: { env: entornoDePrueba } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any;
}

describe("/avisos", () => {
  it.each([
    ["sin sesión", undefined, "/entrar?siguiente=%2Favisos"],
    ["un administrador", "admin" as const, "/admin"],
  ])("%s no entra", async (_, rol, destino) => {
    const args = await argumentos(rol ? { rol } : {});
    const r = await cargarPreferencias(args).catch((e: unknown) => e);
    expect(r).toBeInstanceOf(Response);
    expect((r as Response).headers.get("Location")).toBe(destino);
  });

  it.each([
    ["otro sitio", "https://malo.test", 403],
    ["una opción inventada", ORIGEN, 400],
  ])("no guarda con %s", async (_, origen, estado) => {
    const r = await accionPreferencias(await argumentos({ rol: "candidato", origen }));
    expect((r as { init?: { status?: number } }).init?.status).toBe(estado);
  });
});

describe("/avisos/baja", () => {
  const llave = "e2000000-0000-4000-8000-000000000002";

  it("abrir el enlace no cambia nada, solo revisa su forma", async () => {
    expect(cargarBaja(await argumentos({ llave }))).toEqual({ sirve: true });
    expect(cargarBaja(await argumentos({ llave: "x" }))).toEqual({ sirve: false });
  });

  it("una llave mal escrita es 404 sin llegar a la base", async () => {
    const r = await accionBaja(await argumentos({ llave: "x", origen: ORIGEN }));
    expect(r).toMatchObject({ data: { listo: false }, init: { status: 404 } });
  });
});
