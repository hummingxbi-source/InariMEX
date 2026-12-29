import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { type Descarga, DescargarCv } from "./DescargarCv";
import { diaLargo, folioDe, precio } from "./descarga-textos";

const ver = (descarga: Descarga) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <DescargarCv descarga={descarga} />
    </MemoryRouter>,
  );

describe("el botón de descargar, en Mi CV", () => {
  it("dice el precio que manda el servidor", () => {
    expect(ver({ tipo: "por_pagar", centavos: 4900, dias: 30 })).toContain("Descargar PDF · $49<");
    expect(ver({ tipo: "por_pagar", centavos: 0, dias: 30 })).toContain("Descargar PDF · Gratis");
  });

  it("pagado, baja el archivo y dice hasta cuándo", () => {
    const html = ver({ tipo: "lista", compraId: "c1", hasta: "2027-02-12T05:30:00Z" });
    expect(html).toContain('href="/candidato/cv/compras/c1/archivo"');
    // En UTC ya es día 12; en el centro de México todavía es 11.
    expect(html).toContain("11 de febrero de 2027");
  });

  it("en proceso, lleva a su compra y no al archivo", () => {
    const html = ver({ tipo: "en_proceso", compraId: "c1" });
    expect(html).toContain('href="/candidato/cv/compras/c1"');
    expect(html).not.toContain("archivo");
  });

  it("sin pasarela, no hay botón ni precio", () => {
    const html = ver({ tipo: "apagada" });
    expect(html).not.toMatch(/<a|\$/);
    expect(html).toContain("Muy pronto");
  });
});

describe("textos", () => {
  it("montos, folio y fecha", () => {
    expect(precio(4900)).toBe("$49");
    expect(precio(4950)).toBe("$49.50");
    expect(precio(120000)).toBe("$1,200");
    expect(folioDe("6f1c2a52-6a5e-4d4c-9b7e-1f2a3b4c5d6e")).toBe("6F1C2A52");
    expect(diaLargo("2027-01-12T18:00:00Z")).toBe("12 de enero de 2027");
  });
});
