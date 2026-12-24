import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dondeFallo, nombreDePantalla } from "./medir";

const ORIGEN = "https://app.inarimex.test";
const conPila = (texto: string, archivo = `${ORIGEN}/assets/a-1b.js:1:20`) =>
  Object.assign(new Error(texto), { stack: `Error: ${texto}\n    at f (${archivo})` });

const sendBeacon = vi.fn();
beforeEach(() => {
  vi.stubGlobal("location", { origin: ORIGEN });
  vi.stubGlobal("navigator", { onLine: true, sendBeacon });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  sendBeacon.mockReset();
});
const anotar = async () => (await import("./medir")).anotarError;

it("manda la pantalla, el texto y el lugar", async () => {
  (await anotar())(conPila("x"), "cuenta/inicio");
  expect(sendBeacon).toHaveBeenCalledWith(
    "/api/medicion",
    JSON.stringify({
      ruta: "cuenta/inicio",
      error: { texto: "Error: x", donde: "/assets/a-1b.js:1:20" },
    }),
  );
});

it("no repite, y manda cinco por visita como máximo", async () => {
  const f = await anotar();
  f(conPila("igual"), "x");
  f(conPila("igual"), "x");
  expect(sendBeacon).toHaveBeenCalledOnce();
  for (let i = 0; i < 9; i++) f(conPila(`error ${i}`), "x");
  expect(sendBeacon).toHaveBeenCalledTimes(5);
});

it("ignora las extensiones del navegador y lo que falla sin señal", async () => {
  const f = await anotar();
  f(conPila("ajeno", "chrome-extension://abc/x.js:1:1"), "x", true);
  vi.stubGlobal("navigator", { onLine: false, sendBeacon });
  f(conPila("sin señal"), "x");
  expect(sendBeacon).not.toHaveBeenCalled();
});

it("reconoce el lugar y el nombre de la pantalla", () => {
  expect(dondeFallo(`f@${ORIGEN}/assets/b.js:3:4\ng@${ORIGEN}/assets/c.js:1:1`, ORIGEN)).toBe(
    "/assets/b.js:3:4",
  );
  expect(dondeFallo(undefined, ORIGEN)).toBeNull();
  expect(nombreDePantalla("routes/(publico)/entrar")).toBe("(publico)/entrar");
  expect(nombreDePantalla(undefined)).toBe("root");
});
