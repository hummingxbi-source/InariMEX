import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ColitaA, EsperaColita, EsperaZorro, PuntaColita } from "./Esperas";

describe("esperas con la identidad del zorro", () => {
  it('la "a" trae su trazo y su colita, listos para dibujarse', () => {
    const html = renderToString(<ColitaA />);
    expect(html).toContain('class="colita-a-trazo"');
    expect(html).toContain('class="colita-a-cola"');
    expect(html.match(/pathLength="1"/g)).toHaveLength(2);
  });

  it("las esperas se anuncian a lectores de pantalla", () => {
    expect(renderToString(<EsperaColita />)).toContain('role="status"');
    const zorro = renderToString(<EsperaZorro texto="Ahorita te lo preparo" />);
    expect(zorro).toContain('role="status"');
    expect(zorro).toContain("zorro-cola");
  });

  it("la punta de la colita es blanca con contorno azul marino", () => {
    const html = renderToString(<PuntaColita />);
    expect(html).toContain('fill="#FFFFFF"');
    expect(html).toContain('stroke="#1C3561"');
  });

  it("sin movimiento cuando la persona lo pide", () => {
    const css = readFileSync(join(__dirname, "esperas.css"), "utf8");
    expect(css).toContain("prefers-reduced-motion");
  });
});
