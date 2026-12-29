import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import { SiguesBuscando } from "./SiguesBuscando";

const pintar = (pregunta: "preguntar" | "oculto") =>
  renderToStaticMarkup(
    <RouterProvider
      router={createMemoryRouter([{ path: "/", element: <SiguesBuscando pregunta={pregunta} /> }])}
    />,
  );

it("pregunta sin asustar, y a quien ya se ocultó le dice por qué", () => {
  expect(pintar("preguntar")).toContain("no se borra nada");
  expect(pintar("preguntar")).toContain("Sí, sigo buscando");
  expect(pintar("oculto")).toContain("las empresas ya no te encuentran");
  expect(pintar("oculto")).toContain("Sí, que me encuentren");
});
