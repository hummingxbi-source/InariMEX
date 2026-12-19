import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PASOS_IPHONE } from "./GuiaIphone";

// Las capturas de la guía existen en public/ y el tamaño declarado coincide con el real
// (así la página no brinca al cargar la imagen).
function tamanoWebp(archivo: Buffer): { ancho: number; alto: number } {
  const tipo = archivo.toString("ascii", 12, 16);
  if (tipo === "VP8X") {
    return {
      ancho: 1 + archivo.readUIntLE(24, 3),
      alto: 1 + archivo.readUIntLE(27, 3),
    };
  }
  if (tipo === "VP8 ") {
    return { ancho: archivo.readUInt16LE(26) & 0x3fff, alto: archivo.readUInt16LE(28) & 0x3fff };
  }
  throw new Error(`WebP no reconocido: ${tipo}`);
}

describe("guía para instalar en iPhone", () => {
  it("tiene 6 pasos, cada uno con su captura", () => {
    expect(PASOS_IPHONE).toHaveLength(6);
    for (const paso of PASOS_IPHONE) {
      const ruta = resolve(__dirname, "../../../public", `.${paso.imagen}`);
      const archivo = readFileSync(ruta);
      expect(archivo.toString("ascii", 0, 4)).toBe("RIFF");
      expect(tamanoWebp(archivo)).toEqual({ ancho: paso.ancho, alto: paso.alto });
      expect(paso.alt.length).toBeGreaterThan(5);
    }
  });
});
