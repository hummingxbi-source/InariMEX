import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { diaCorto, Embudo, Medidor, PorCategoria, PorDia } from "./Graficas";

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
    expect(html).toContain('<rect width="100%"');
  });

  it("el día no se recorre por la zona horaria", () => {
    expect(diaCorto("2026-12-01")).toMatch(/^1 dic/);
  });

  it("sin datos no dibuja una gráfica vacía", () => {
    const html = renderToStaticMarkup(
      <PorDia titulo="Candidatos" hoy="2026-12-22" dias={[{ dia: "2026-12-22", cuantos: 0 }]} />,
    );
    expect(html).toContain("0 en 30 días");
    expect(html).not.toContain("<rect");
  });

  it("cada barra mide lo que dice su número", () => {
    expect(medidor(0, 3)).toContain('<rect width="0%"');
    expect(medidor(1, 4)).toContain('<rect width="25%"');

    const dias = [
      { dia: "2026-12-21", cuantos: 1 },
      { dia: "2026-12-22", cuantos: 4 },
    ];
    const porDia = renderToStaticMarkup(<PorDia titulo="x" hoy="2026-12-22" dias={dias} />);
    expect(porDia).toContain('<rect y="75%"');
    expect(porDia).toContain('<rect y="0%"');

    const filas = [
      { nombre: "Salud", cuantos: 4 },
      { nombre: "Escuelas", cuantos: 1 },
    ];
    const porCategoria = renderToStaticMarkup(<PorCategoria filas={filas} />);
    expect(porCategoria).toContain('<rect width="100%"');
    expect(porCategoria).toContain('<rect width="25%"');
  });

  it("el embudo dice qué parte siguió, sin dividir entre cero", () => {
    const embudo = (...cuantos: number[]) =>
      renderToStaticMarkup(
        <Embudo titulo="x" pasos={cuantos.map((c, i) => ({ nombre: `Paso ${i}`, cuantos: c }))} />,
      );
    const html = embudo(8, 6, 0, 0);
    expect(html).toContain("Siguió el 75 % del paso anterior");
    expect(html).toContain('<rect width="75%"');
    expect(html.match(/Siguió el/g)).toHaveLength(2);
    expect(html).not.toContain("NaN");
    expect(embudo(0, 0)).toContain("Nadie se ha registrado en este tiempo");
  });
});
