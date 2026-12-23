import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { politicaDeContenido } from "../server/nucleo/encabezados";

// La CSP (server/nucleo/encabezados.ts) tiene style-src 'self': el navegador ignora los atributos
// style="" y las etiquetas <style> que llegan en el HTML, así que la pantalla sale mal al abrirla
// directo o al recargar. Al navegar dentro de la app sí se ven, y por eso es fácil no notarlo.
//
// En su lugar: clases de Tailwind; atributos de SVG (width, height, x, y) para una gráfica; o, si
// el valor cambia mientras se usa, ponerlo sobre el elemento con una ref (elemento.style.x = …).
//
// packages/correos no entra: los correos sí necesitan estilos en línea y no pasan por la CSP.

const RAIZ = join(__dirname, "../../..");
const CARPETAS = ["apps/web/app", "packages/ui/src", "packages/cv-plantillas/src"];

const PROHIBIDO = /\bstyle\s*=\s*[{"']|<style\b/;

const sinComentarios = (codigo: string) =>
  codigo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

const pantallas = CARPETAS.flatMap((carpeta) =>
  readdirSync(join(RAIZ, carpeta), { recursive: true, encoding: "utf8" })
    .filter((ruta) => ruta.endsWith(".tsx") && !ruta.includes(".test."))
    .map((ruta) => `${carpeta}/${ruta.replaceAll("\\", "/")}`),
);

describe("ninguna pantalla usa estilos en línea", () => {
  it("la CSP los sigue bloqueando", () => {
    expect(politicaDeContenido("x", "produccion")).toContain("style-src 'self';");
  });

  it("revisa las pantallas de las tres partes y los componentes compartidos", () => {
    for (const parte of ["routes/candidato/", "routes/empresa/", "routes/admin/", "packages/ui/"]) {
      expect(pantallas.some((ruta) => ruta.includes(parte))).toBe(true);
    }
  });

  it("reconoce las formas de escribirlos", () => {
    for (const malo of ["<p style={{ width: 1 }} />", '<p style="a:b">', "<style>{css}</style>"]) {
      expect(malo).toMatch(PROHIBIDO);
    }
    expect(sinComentarios('// no con style=""\nel.style.width = "1px";')).not.toMatch(PROHIBIDO);
  });

  it.each(pantallas)("%s", (ruta) => {
    const codigo = sinComentarios(readFileSync(join(RAIZ, ruta), "utf8"));
    // Solo la línea que falla, no el archivo completo.
    expect(codigo.split("\n").filter((linea) => PROHIBIDO.test(linea))).toEqual([]);
  });
});
