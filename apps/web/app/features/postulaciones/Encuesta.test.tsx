import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import { AvisoEncuesta, GraciasPorContestar, PreguntasDeEntrevista } from "./Encuesta";

const pintar = (element: React.ReactNode) =>
  renderToStaticMarkup(<RouterProvider router={createMemoryRouter([{ path: "/", element }])} />);

it("empieza solo con la primera pregunta", () => {
  const html = pintar(<PreguntasDeEntrevista errores={undefined} />);
  expect(html).toContain("¿Se hizo la entrevista?");
  expect(html).not.toContain("¿Te trataron con respeto?");
});

it("marca lo que falta", () => {
  const html = pintar(<PreguntasDeEntrevista errores={{ seHizo: "Dinos si se hizo" }} />);
  expect(html).toContain("Dinos si se hizo");
  expect(html).toContain("aria-describedby");
});

it("el aviso lleva a la encuesta y dice cuál es", () => {
  const aviso = (cual: "entrevista" | "respuesta") =>
    pintar(<AvisoEncuesta postulacionId="p1" empresa="Clínica Ficticia" cual={cual} />);
  expect(aviso("entrevista")).toContain('href="/candidato/postulaciones/p1/encuesta"');
  expect(aviso("entrevista")).toContain("¿Cómo te fue en tu entrevista con Clínica Ficticia?");
  expect(aviso("respuesta")).toContain("¿Clínica Ficticia te dio una respuesta?");
});

it("cuando algo estuvo mal, dice que se revisa y a dónde llamar", () => {
  const html = pintar(<GraciasPorContestar como="revision" />);
  expect(html).toContain("La empresa no sabe que fuiste tú");
  expect(html).toContain("tel:911");
  expect(html).toContain("tel:8005533000");
  expect(pintar(<GraciasPorContestar como="gracias" />)).not.toContain("tel:");
});
