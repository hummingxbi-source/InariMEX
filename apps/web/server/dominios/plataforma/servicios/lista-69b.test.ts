import { describe, expect, it, vi } from "vitest";
import { actualizarLista69b, leerLista69b } from "./lista-69b";

// RFC y nombres inventados, con la forma del archivo real.
const ENCABEZADO = [
  "Información actualizada al 30 de noviembre de 2026; los listados son públicos,,,",
  "Listado completo de contribuyentes (Artículo 69-B del CFF),,,",
  "No,RFC,Nombre del Contribuyente,Situación del contribuyente",
];
/** En Windows-1252, como lo publica el SAT. */
const archivo = (...filas: string[]) =>
  Uint8Array.from([...ENCABEZADO, ...filas].join("\r\n"), (c) => c.charCodeAt(0)).buffer;

describe("leerLista69b", () => {
  it("separa presuntos y definitivos, y deja fuera a quien aclaró su situación", () => {
    const lista = leerLista69b(
      archivo(
        '1,AAA010101AA1,"EMPRESA UNO, S.A. DE C.V.",Definitivo',
        '2,BBB010101BB2,"EMPRESA ""DOS""\r\nEN DOS LÍNEAS",Presunto',
        "3,ÑÑÑ010101CC3,EMPRESA TRES,Definitivo",
        "4,DDD010101DD4,EMPRESA CUATRO,Desvirtuado",
        "5,EEE010101EE5,EMPRESA CINCO,Sentencia Favorable",
        "6,XXXXXXXXXXXX,XXXXXXXXXX,Definitivo",
      ),
    );
    expect(lista).toEqual({
      corte: "30 de noviembre de 2026",
      definitivos: ["AAA010101AA1", "ÑÑÑ010101CC3"],
      presuntos: ["BBB010101BB2"],
    });
  });

  it("también lee UTF-8", () => {
    const { buffer } = new TextEncoder().encode(
      [...ENCABEZADO, "1,ÑAA010101AA1,X,Presunto"].join("\n"),
    );
    expect(leerLista69b(buffer as ArrayBuffer).presuntos).toEqual(["ÑAA010101AA1"]);
  });

  it.each([
    ["una situación nueva", archivo("1,AAA010101AA1,X,En proceso")],
    ["una página en lugar del archivo", new TextEncoder().encode("<html>Error</html>").buffer],
    ["comillas sin cerrar", archivo('1,AAA010101AA1,"X,Definitivo')],
  ])("falla con %s", (_caso, bytes) => {
    expect(() => leerLista69b(bytes as ArrayBuffer)).toThrow();
  });
});

describe("actualizarLista69b", () => {
  const preparar = (descarga: { bytes: ArrayBuffer; etag: string } | null) => ({
    version: vi.fn(async () => "v1"),
    descargar: vi.fn(async () => descarga),
    sinCambios: vi.fn(async () => undefined),
    guardar: vi.fn(async () => 1),
  });

  it("si es la misma versión, solo anota que se revisó", async () => {
    const repo = preparar(null);
    expect(await actualizarLista69b(repo)).toBeNull();
    expect(repo.descargar).toHaveBeenCalledWith("v1");
    expect(repo.sinCambios).toHaveBeenCalled();
    expect(repo.guardar).not.toHaveBeenCalled();
  });

  it("si cambió, la guarda con su versión", async () => {
    const repo = preparar({ bytes: archivo("1,AAA010101AA1,X,Presunto"), etag: "v2" });
    expect(await actualizarLista69b(repo)).toBe(1);
    expect(repo.guardar).toHaveBeenCalledWith({
      etag: "v2",
      corte: "30 de noviembre de 2026",
      presuntos: ["AAA010101AA1"],
      definitivos: [],
    });
  });

  it("si no la entiende, no toca la que ya estaba", async () => {
    const repo = preparar({ bytes: new ArrayBuffer(0), etag: "v2" });
    await expect(actualizarLista69b(repo)).rejects.toThrow();
    expect(repo.guardar).not.toHaveBeenCalled();
  });
});
