import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarraAvance } from "./BarraAvance";

const pasos = { datos: true, experiencia: false, formacion: true, puesto: false, diseno: true };

describe("barra de avance en cinco tramos", () => {
  it("llena un tramo por paso listo y marca el paso actual", () => {
    const html = renderToString(
      <BarraAvance porcentaje={50} pasosHechos={pasos} actual="experiencia" />,
    );
    expect(html.match(/<li/g)).toHaveLength(5);
    expect(html.match(/bg-orange/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Experiencia: falta" aria-current="step"');
    expect(html).toContain("50<!-- -->% de tu perfil");
  });

  it("el tramo de diseño se llena cuando el CV está completo", () => {
    const todo = { datos: true, experiencia: true, formacion: true, puesto: true, diseno: true };
    const html = renderToString(<BarraAvance porcentaje={100} pasosHechos={todo} />);
    expect(html.match(/bg-orange/g)).toHaveLength(5);
  });
});
