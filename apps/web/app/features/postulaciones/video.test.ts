import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CORTE_MS, minutosYSegundos, problemaDelArchivo, subirVideo } from "./video";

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

describe("subirVideo", () => {
  const video = new Blob(["x"], { type: "video/webm" });
  const pausa = vi.fn(async () => {});
  let pedidas = 0;
  beforeEach(() => {
    pedidas = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ uid: `u${++pedidas}`, url: `/subir/${pedidas}` })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("si se corta la red, intenta otra vez con una dirección nueva", async () => {
    const enviar = vi.fn(async (url: string) => {
      if (url === "/subir/1") throw new Error("red");
    });
    expect(await subirVideo("v1", video, () => {}, { enviar, pausa })).toBe("u2");
    expect(enviar.mock.calls.map(([url]) => url)).toEqual(["/subir/1", "/subir/2"]);
  });

  it("a la tercera se rinde", async () => {
    const enviar = vi.fn(async () => {
      throw new Error("red");
    });
    await expect(subirVideo("v1", video, () => {}, { enviar, pausa })).rejects.toThrow();
    expect(enviar).toHaveBeenCalledTimes(3);
  });

  it("si el servidor dice que no, no insiste", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    const enviar = vi.fn(async () => {});
    await expect(subirVideo("v1", video, () => {}, { enviar, pausa })).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(enviar).not.toHaveBeenCalled();
  });
});
