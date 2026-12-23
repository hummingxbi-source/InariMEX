import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ContenidoRevision } from "./ContenidoRevision";

const ver = (antes: Record<string, unknown>, ahora: Record<string, unknown>) =>
  renderToStaticMarkup(<ContenidoRevision revision={{ tipo: "cambio", antes, ahora }} />);

it("muestra lo que cambia, en orden, y calla lo que quedó igual", () => {
  const html = ver(
    { sueldo_max: 15000, titulo: "Chef", municipio: "Toluca", campos_sector: {} },
    {
      sueldo_max: 18000,
      titulo: "Cocinera",
      municipio: "Toluca",
      campos_sector: { grupos: [1, 2] },
    },
  );
  expect(html).toContain("$18,000 al mes");
  expect(html).toContain("grupos: 1, 2");
  expect(html).not.toContain("Municipio");
  expect(html.indexOf("Puesto")).toBeLessThan(html.indexOf("Sueldo hasta"));
});

it("un dato que no conoce también se ve: nada se aprueba a ciegas", () => {
  expect(ver({ nuevo: null }, { nuevo: "<b>x</b>" })).toContain("&lt;b&gt;x&lt;/b&gt;");
  expect(ver({ cp: "50000" }, { cp: "50000" })).toContain("Nada");
});
