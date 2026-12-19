import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "./PantallaDeCarga";

describe("pantalla de carga al abrir la app", () => {
  it("va en el HTML del servidor con la a, las letras y la frase de inarimex.com", () => {
    const html = renderToString(<PantallaDeCarga />);
    expect(html).toContain('class="pantalla-carga"');
    expect(html).toContain('class="ld-a"');
    expect(html.match(/class="ld-l ld-i\d"/g)).toHaveLength(7);
    expect(html).toContain("Cada talento tiene su lugar");
    // En el servidor siempre se pinta; se marca como mostrada hasta que corre en el navegador.
    expect(seMuestraPantallaDeCarga()).toBe(true);
  });

  it("se quita sola con CSS aunque no cargue JavaScript", () => {
    const css = readFileSync(join(__dirname, "pantalla-carga.css"), "utf8");
    expect(css).toMatch(/\.pantalla-carga \{[^}]*animation: pc-salir/);
    expect(css).toContain("prefers-reduced-motion");
  });
});
