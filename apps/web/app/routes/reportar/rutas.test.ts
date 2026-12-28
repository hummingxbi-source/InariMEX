import { describe, expect, it } from "vitest";
import { cookieDeSesion, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { action, loader } from "./reportar";

// Quién llega a reportar y qué se rechaza. Ninguna de estas pruebas llega a la base.

const ORIGEN = "https://app.inarimex.test";
const EXP = Math.floor(Date.now() / 1000) + 3600;
const ID = "e2000000-0000-4000-8000-000000000002";

async function argumentos({
  rol,
  cuerpo,
  origen = ORIGEN,
  tipo = "vacante",
  id = ID,
}: {
  rol?: "candidato" | "admin";
  cuerpo?: object;
  origen?: string;
  tipo?: string;
  id?: string;
}) {
  const encabezados = new Headers(cuerpo ? { Origin: origen } : {});
  if (rol) {
    const sesion = sesionDesdeTokens(tokensDe({ rol, exp: EXP }), { recordar: false });
    if (!sesion) throw new Error("sesión de prueba inválida");
    const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
    encabezados.set("Cookie", par ?? "");
  }
  return {
    request: new Request(`${ORIGEN}/reportar/${tipo}/${id}`, {
      method: cuerpo ? "POST" : "GET",
      headers: encabezados,
      ...(cuerpo ? { body: new URLSearchParams({ ...cuerpo }) } : {}),
    }),
    params: { tipo, id },
    context: { cloudflare: { env: entornoDePrueba } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any;
}
const cuerpo = { motivo: "dinero", relato: "Me pidieron una cuota" };

describe("/reportar", () => {
  it.each([
    ["sin sesión", undefined, `/entrar?siguiente=${encodeURIComponent(`/reportar/vacante/${ID}`)}`],
    ["un administrador", "admin" as const, "/admin"],
  ])("%s no entra ni manda", async (_, rol, destino) => {
    const quien = rol ? { rol } : {};
    const destinoDe = (r: unknown) => (r as Response).headers.get("Location");
    const ver = await loader(await argumentos(quien)).catch((e: unknown) => e);
    const mandar = await action(await argumentos({ ...quien, cuerpo })).catch((e: unknown) => e);
    expect([destinoDe(ver), destinoDe(mandar)]).toEqual([destino, destino]);
  });

  it.each([
    { tipo: "empresa", id: ID },
    { tipo: "vacante", id: "1" },
  ])("lo que no se puede reportar es 404: %j", async (que) => {
    const args = await argumentos({ rol: "candidato", ...que });
    const r = await loader(args).catch((e: unknown) => e);
    expect(r).toMatchObject({ init: { status: 404 } });
  });

  it("rechaza otro origen y lo que viene vacío", async () => {
    const origen = "https://malo.test";
    expect(await action(await argumentos({ rol: "candidato", cuerpo, origen }))).toMatchObject({
      init: { status: 403 },
    });
    const vacio = { motivo: "", relato: " " };
    expect(await action(await argumentos({ rol: "candidato", cuerpo: vacio }))).toMatchObject({
      data: { campos: { motivo: expect.any(String), relato: expect.any(String) } },
      init: { status: 400 },
    });
  });

  it("corta lo que anuncia pesar de más, antes de leerlo", async () => {
    const args = await argumentos({ rol: "candidato", cuerpo });
    args.request.headers.set("Content-Length", String(50 * 1024 * 1024));
    expect(await action(args)).toMatchObject({
      data: { campos: { fotos: expect.any(String) } },
      init: { status: 400 },
    });
    expect(args.request.bodyUsed).toBe(false);
  });
});
