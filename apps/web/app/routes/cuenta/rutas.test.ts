import { describe, expect, it } from "vitest";
import { cookieDeSesion, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { action, loader } from "./borrar";
import * as contrasena from "./contrasena";
import * as correo from "./correo";
import * as datos from "./datos";
import * as archivo from "./datos-archivo";
import * as dispositivos from "./dispositivos";
import * as inicio from "./inicio";

// Quién llega a borrar su cuenta y qué se rechaza. Ninguna de estas pruebas llega a la base.

const ORIGEN = "https://app.inarimex.test";
const EXP = Math.floor(Date.now() / 1000) + 3600;

async function argumentos(
  rol?: "candidato" | "admin",
  cuerpo?: object,
  origen = ORIGEN,
  ruta = "/cuenta/borrar",
) {
  const encabezados = new Headers(cuerpo ? { Origin: origen } : {});
  if (rol) {
    const sesion = sesionDesdeTokens(tokensDe({ rol, exp: EXP }), { recordar: false });
    if (!sesion) throw new Error("sesión de prueba inválida");
    const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
    encabezados.set("Cookie", par ?? "");
  }
  return {
    request: new Request(`${ORIGEN}${ruta}`, {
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

describe.each([
  ["/cuenta", inicio.loader],
  ["/cuenta/correo", correo.loader],
  ["/cuenta/contrasena", contrasena.loader],
  ["/cuenta/datos", datos.loader],
  ["/cuenta/dispositivos", dispositivos.loader],
])("%s", (ruta, cargar) => {
  it.each([
    ["sin sesión", undefined, `/entrar?siguiente=${encodeURIComponent(ruta)}`],
    ["un administrador", "admin" as const, "/admin"],
  ])("%s no entra", async (_, rol, destino) => {
    const r = await cargar(await argumentos(rol, undefined, ORIGEN, ruta)).catch((e: unknown) => e);
    expect((r as Response).headers.get("Location")).toBe(destino);
  });
});

describe("cambiar la contraseña", () => {
  const enviar = async (cuerpo: object, origen = ORIGEN) =>
    contrasena.action(await argumentos("candidato", cuerpo, origen, "/cuenta/contrasena"));

  it("rechaza lo que viene de otro sitio", async () => {
    const cuerpo = { actual: "x", contrasena: "una-nueva-larga", confirmacion: "una-nueva-larga" };
    expect(await enviar(cuerpo, "https://malo.test")).toMatchObject({ init: { status: 403 } });
  });

  it.each([
    ["sin la actual", { contrasena: "una-nueva-larga", confirmacion: "una-nueva-larga" }, "actual"],
    ["muy corta", { actual: "x", contrasena: "corta", confirmacion: "corta" }, "contrasena"],
    [
      "si no coinciden",
      { actual: "x", contrasena: "una-nueva-larga", confirmacion: "otra" },
      "confirmacion",
    ],
  ])("no la cambia %s", async (_, cuerpo, campo) => {
    expect(await enviar(cuerpo)).toMatchObject({
      data: { campos: { [campo]: expect.any(String) } },
      init: { status: 400 },
    });
  });
});

describe("cambiar el correo", () => {
  const enviar = async (cuerpo: object, origen = ORIGEN) =>
    correo.action(await argumentos("candidato", cuerpo, origen, "/cuenta/correo"));

  it("rechaza lo que viene de otro sitio", async () => {
    const cuerpo = { correo: "otra@prueba.test", contrasena: "x" };
    expect(await enviar(cuerpo, "https://malo.test")).toMatchObject({ init: { status: 403 } });
  });

  it.each([
    ["sin contraseña", { correo: "otra@prueba.test" }, "contrasena"],
    ["con un correo mal escrito", { correo: "otra", contrasena: "x" }, "correo"],
    ["con un código corto", { buzon: "nuevo", codigo: "123" }, "codigo"],
  ])("no sigue %s", async (_, cuerpo, campo) => {
    expect(await enviar(cuerpo)).toMatchObject({
      data: { campos: { [campo]: expect.any(String) } },
      init: { status: 400 },
    });
  });
});

describe("cerrar un dispositivo", () => {
  const cerrar = async (cuerpo: object, origen = ORIGEN) =>
    dispositivos.action(await argumentos("candidato", cuerpo, origen, "/cuenta/dispositivos"));

  it("rechaza lo que viene de otro sitio", async () => {
    expect(await cerrar({ id: "todos" }, "https://malo.test")).toMatchObject({
      init: { status: 403 },
    });
  });

  it("no acepta cualquier cosa", async () => {
    expect(await cerrar({ id: "1 or 1=1" })).toMatchObject({ init: { status: 400 } });
  });
});

describe("descargar mis datos", () => {
  const pedir = async (rol?: "candidato" | "admin", cuerpo = {}, origen = ORIGEN) =>
    archivo
      .action(await argumentos(rol, cuerpo, origen, "/cuenta/datos/archivo"))
      .catch((e: unknown) => e) as Promise<Response>;

  it.each([
    ["sin contraseña", "candidato" as const, ORIGEN, "/cuenta/datos?error=contrasena"],
    ["desde otro sitio", "candidato" as const, "https://malo.test", "/cuenta/datos?error=fallo"],
    ["un administrador", "admin" as const, ORIGEN, "/admin"],
  ])("%s no hay archivo", async (_, rol, origen, destino) => {
    const r = await pedir(rol, { contrasena: "" }, origen);
    expect(r.headers.get("Location")).toBe(destino);
    expect(r.headers.get("Content-Disposition")).toBeNull();
  });
});
