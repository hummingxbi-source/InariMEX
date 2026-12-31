import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { estaFiltrada } from "./contrasenas";

// SHA-1 de "password": 5BAA6 1E4C9B93F3F0682250B6CF8331B7EE68FD8
const RESTO = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";
const pedir = vi.fn<typeof fetch>();
const contesta = (texto: string, status = 200) =>
  pedir.mockResolvedValue(new Response(texto, { status }));

beforeEach(() => {
  pedir.mockReset();
  vi.stubGlobal("fetch", pedir);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("estaFiltrada", () => {
  it("reconoce una contraseña filtrada y solo manda 5 letras de su huella", async () => {
    contesta(`0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n${RESTO}:52256179\r\n`);
    expect(await estaFiltrada("password")).toBe(true);
    const [url, opciones] = pedir.mock.calls[0] ?? [];
    expect(url).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(JSON.stringify([url, opciones])).not.toMatch(/password"|1E4C9B/);
  });

  it("acepta la que no está, y no cuenta el relleno", async () => {
    contesta("0018A45C4D1DEF81644B54AB7F969B88D65:3");
    expect(await estaFiltrada("password")).toBe(false);
    contesta(`${RESTO}:0`);
    expect(await estaFiltrada("password")).toBe(false);
  });

  it("si el servicio falla o no contesta, la acepta y queda en el registro", async () => {
    contesta("", 503);
    expect(await estaFiltrada("password")).toBe(false);
    pedir.mockRejectedValue(new DOMException("tarde", "TimeoutError"));
    expect(await estaFiltrada("password")).toBe(false);
    expect(console.warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("password");
  });
});
