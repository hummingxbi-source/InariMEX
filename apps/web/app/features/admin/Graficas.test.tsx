import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { diaCorto, Medidor, PorDia } from "./Graficas";

const medidor = (valor: number, meta: number) =>
  renderToStaticMarkup(<Medidor titulo="Candidatos" valor={valor} meta={meta} detalle="x" />);

describe("tablero", () => {
  it("dice cuánto falta, en singular y en plural", () => {
    expect(medidor(0, 3)).toContain("Faltan 3 para la meta");
    expect(medidor(2, 3)).toContain("Falta 1 para la meta");
  });

  it("al pasar la meta la barra no se sale", () => {
    const html = medidor(1200, 50);
    expect(html).toContain("¡Meta cumplida!");
    expect(html).toContain("1,200");
    expect(html).toContain("width:100%");
  });

  it("el día no se recorre por la zona horaria", () => {
    expect(diaCorto("2026-12-01")).toMatch(/^1 dic/);
  });

  it("sin datos no dibuja una gráfica vacía", () => {
    const html = renderToStaticMarkup(
      <PorDia titulo="Candidatos" hoy="2026-12-22" dias={[{ dia: "2026-12-22", cuantos: 0 }]} />,
    );
    expect(html).toContain("0 en 30 días");
    expect(html).not.toContain("height");
  });
});
