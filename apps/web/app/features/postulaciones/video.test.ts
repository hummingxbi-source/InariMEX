import { afterEach, describe, expect, it, vi } from "vitest";
import { CORTE_MS, hayQueRecargar, minutosYSegundos, problemaDelArchivo } from "./video";

describe("el video de una postulación (RF-35)", () => {
  it("se corta antes de los 60 segundos, con margen para cerrar el archivo", () => {
    expect(CORTE_MS).toBeLessThan(60_000);
    expect(CORTE_MS).toBeGreaterThan(59_000);
  });

  it.each([
    [60, "1:00"],
    [7.4, "0:07"],
    [-0.2, "0:00"],
  ])("%s segundos se leen %s", (s, texto) => {
    expect(minutosYSegundos(s)).toBe(texto);
  });

  const mp4 = { type: "video/mp4", size: 1000 };
  it("de la galería: hasta 60 segundos, y si no se sabe cuánto dura se deja pasar", () => {
    expect(problemaDelArchivo(mp4, 60.4)).toBeNull();
    expect(problemaDelArchivo(mp4, null)).toBeNull();
    expect(problemaDelArchivo({ ...mp4, type: "video/quicktime" }, 30)).toBeNull();
    expect(problemaDelArchivo(mp4, 80)).toContain("1:20");
  });

  it("de la galería: ni fotos ni archivos enormes", () => {
    expect(problemaDelArchivo({ ...mp4, type: "image/jpeg" }, null)).toContain("no es un video");
    expect(problemaDelArchivo({ ...mp4, size: 201 * 1024 * 1024 }, 10)).toContain("200 MB");
  });
});

describe("recargar para que se permita la cámara", () => {
  const RUTA = "/candidato/vacantes/v1/postularme";
  const conAlmacen = () => {
    const datos = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => datos.set(k, v),
      removeItem: (k: string) => datos.delete(k),
    });
  };
  afterEach(() => vi.unstubAllGlobals());

  it("recarga también la segunda vez que se entra a la misma vacante", () => {
    conAlmacen();
    expect(hayQueRecargar(false, RUTA)).toBe(true);
    expect(hayQueRecargar(true, RUTA)).toBe(false);
    expect(hayQueRecargar(false, RUTA)).toBe(true);
  });

  it("si recargar no la permitió, no se queda recargando", () => {
    conAlmacen();
    expect(hayQueRecargar(false, RUTA)).toBe(true);
    expect(hayQueRecargar(false, RUTA)).toBe(false);
  });

  it("sin almacenamiento no recarga", () => {
    vi.stubGlobal("sessionStorage", undefined);
    expect(hayQueRecargar(false, RUTA)).toBe(false);
  });
});
