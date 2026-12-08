import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// La CSP de la app (server/nucleo/encabezados.ts) tiene style-src 'self': el navegador ignora los
// atributos style="" que llegan en el HTML. Esta prueba evita que la Parte A los vuelva a usar.
// Para valores que cambian, aplícalos sobre el elemento con una ref (elemento.style.x = …).

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.tsx$/.test(nombre) && !nombre.includes(".test.") ? [ruta] : [];
  });
}

const CARPETAS_A = [
  join(__dirname),
  join(__dirname, "../recorrido"),
  join(__dirname, "../../routes/candidato"),
  join(__dirname, "../../../../../packages/cv-plantillas/src"),
];

describe("Parte A sin estilos en línea", () => {
  it.each(CARPETAS_A.flatMap(archivos))("%s no usa style={...}", (ruta) => {
    expect(readFileSync(ruta, "utf8")).not.toMatch(/\bstyle=\{/);
  });
});
