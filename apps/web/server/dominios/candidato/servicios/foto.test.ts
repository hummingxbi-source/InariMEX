import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioFoto } from "../repositorios/foto";
import { crearServicioFoto, formatoDeImagen, TAMANO_MAXIMO_FOTO } from "./foto";

const webp = new Uint8Array([
  ...new TextEncoder().encode("RIFF"),
  0,
  0,
  0,
  0,
  ...new TextEncoder().encode("WEBPVP8 "),
]);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const svg = new TextEncoder().encode('<svg onload="alert(1)"></svg>');

function repoFalso() {
  const guardadas: { id: string; tipo: string }[] = [];
  const repo: RepositorioFoto = {
    async guardar(id, _b, tipo) {
      guardadas.push({ id, tipo });
      return `${id}/foto.${tipo}`;
    },
    async leer(ruta) {
      return ruta === "ana/foto.webp"
        ? { bytes: new ArrayBuffer(4), tipoMime: "image/webp" }
        : null;
    },
    async quitar() {},
  };
  return { repo, guardadas };
}

describe("formatoDeImagen", () => {
  it("reconoce WebP y JPEG por su firma", () => {
    expect(formatoDeImagen(webp)).toBe("webp");
    expect(formatoDeImagen(jpeg)).toBe("jpg");
  });

  it("rechaza PNG, SVG y archivos vacíos o cortos", () => {
    expect(formatoDeImagen(png)).toBeNull();
    expect(formatoDeImagen(svg)).toBeNull();
    expect(formatoDeImagen(new Uint8Array())).toBeNull();
    expect(formatoDeImagen(new Uint8Array([0xff]))).toBeNull();
  });
});

describe("servicio de foto", () => {
  it("guarda WebP y JPEG con su formato real", async () => {
    const f = repoFalso();
    const s = crearServicioFoto(f);
    await s.guardar("ana", webp);
    await s.guardar("ana", jpeg);
    expect(f.guardadas).toEqual([
      { id: "ana", tipo: "webp" },
      { id: "ana", tipo: "jpg" },
    ]);
  });

  it("rechaza archivos que no son imagen aunque se llamen .webp", async () => {
    const s = crearServicioFoto(repoFalso());
    await expect(s.guardar("ana", svg)).rejects.toBeInstanceOf(EntradaInvalida);
  });

  it("rechaza fotos vacías o de más de 2 MB", async () => {
    const s = crearServicioFoto(repoFalso());
    await expect(s.guardar("ana", new Uint8Array())).rejects.toBeInstanceOf(EntradaInvalida);
    const grande = new Uint8Array(TAMANO_MAXIMO_FOTO + 1);
    grande.set(webp);
    await expect(s.guardar("ana", grande)).rejects.toBeInstanceOf(EntradaInvalida);
  });

  it("leer sin foto guardada responde no encontrado", async () => {
    const s = crearServicioFoto(repoFalso());
    await expect(s.leer(null)).rejects.toBeInstanceOf(NoEncontrado);
    await expect(s.leer("otra/foto.webp")).rejects.toBeInstanceOf(NoEncontrado);
    await expect(s.leer("ana/foto.webp")).resolves.toMatchObject({ tipoMime: "image/webp" });
  });
});
