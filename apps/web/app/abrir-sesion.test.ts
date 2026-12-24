import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { sesionDesdeTokens } from "../server/nucleo";
import { entornoDePrueba, tokensDe } from "../server/nucleo/pruebas/apoyo";
import { abrirSesion } from "./abrir-sesion.server";

const sesion = sesionDesdeTokens(
  tokensDe({ rol: "candidato", exp: Math.floor(Date.now() / 1000) + 3600 }),
  { recordar: false },
);
if (!sesion) throw new Error("sesión de prueba inválida");
const peticion = new Request("https://app.inarimex.test/entrar", {
  headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Firefox/140.0" },
});

it("entrega las dos cookies y registra el navegador", async () => {
  const registrar = vi.fn(async () => {});
  const cookies = (await abrirSesion(peticion, sesion, entornoDePrueba, registrar)).getSetCookie();
  expect(cookies.map((c) => c.split("=")[0])).toEqual(["__Host-sesion", "__Host-dispositivo"]);
  expect(registrar).toHaveBeenCalledWith(expect.any(String), "Firefox en Windows");
});

it("si no se puede registrar, la persona entra igual", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const registrar = vi.fn(async () => {
    throw new Error("sin base");
  });
  const r = await abrirSesion(peticion, sesion, entornoDePrueba, registrar);
  expect(r.getSetCookie()).toHaveLength(2);
});

it("ninguna ruta entrega una sesión sin pasar por aquí", () => {
  const rutas = join(__dirname, "routes");
  const directas = readdirSync(rutas, { recursive: true, encoding: "utf8" }).filter(
    (r) =>
      /\.tsx?$/.test(r) &&
      !r.includes(".test.") &&
      readFileSync(join(rutas, r), "utf8").includes("cookieDeSesion("),
  );
  expect(directas).toEqual([]);
});
