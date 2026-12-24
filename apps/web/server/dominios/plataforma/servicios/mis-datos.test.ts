import { expect, it } from "vitest";
import { escribirMisDatos } from "./mis-datos";

it("escribe cada sección con sus etiquetas", () => {
  const texto = escribirMisDatos(
    [
      { titulo: "Tu cuenta", filas: [{ Nombre: "Ana Prueba", Celular: null, "Con foto": true }] },
      {
        titulo: "Tu experiencia",
        filas: [
          { Puesto: "Enfermera", Turnos: ["matutino", "mixto"], Idiomas: [] },
          { Puesto: "Cajera", Actividades: "Cobrar\nAcomodar" },
        ],
      },
      { titulo: "Tus estudios", filas: [] },
    ],
    new Date("2026-12-24T01:00:00Z"),
  );
  expect(texto).toBe(
    [
      "\uFEFFMIS DATOS EN INARIMEX",
      "Preparado el 23 de diciembre de 2026",
      "",
      "",
      "TU CUENTA",
      "  Nombre: Ana Prueba",
      "  Con foto: Sí",
      "",
      "",
      "TU EXPERIENCIA",
      "  Puesto: Enfermera",
      "  Turnos: matutino, mixto",
      "",
      "  Puesto: Cajera",
      "  Actividades: Cobrar",
      "    Acomodar",
      "",
      "",
      "TUS ESTUDIOS",
      "  Nada guardado.",
      "",
    ].join("\r\n"),
  );
});
