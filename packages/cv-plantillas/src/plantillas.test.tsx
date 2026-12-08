import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type DatosPlantilla, iniciales, PlantillaCv } from "./index";

const datos: DatosPlantilla = {
  nombre: "Ana Prueba López",
  puesto: "Enfermera general",
  contacto: ["ana@prueba.test", "55 1234 5678", "Metepec"],
  fotoUrl: null,
  resumen: "Tres años en urgencias.",
  experiencias: [
    {
      puesto: "Auxiliar",
      empresa: "Clínica Ficticia",
      periodo: "2022 – Actual",
      actividades: null,
    },
  ],
  formaciones: [{ titulo: "Licenciatura", escuela: "UAEM", periodo: "2015 – 2019", detalle: null }],
  certificaciones: [{ nombre: "Manejo de RPBI", detalle: "2022" }],
  habilidades: ["Curaciones"],
  idiomas: [],
  preferencias: ["Turno matutino"],
};

describe("iniciales", () => {
  it("usa la primera letra del primer y último nombre", () => {
    expect(iniciales("Ana Prueba López")).toBe("AL");
    expect(iniciales("  ana ")).toBe("A");
    expect(iniciales("")).toBe("?");
  });
});

describe("PlantillaCv", () => {
  for (const diseno of ["clasico", "moderno", "compacto"] as const) {
    it(`${diseno}: muestra los datos y la marca de agua`, () => {
      const html = renderToStaticMarkup(<PlantillaCv datos={datos} diseno={diseno} marcaDeAgua />);
      expect(html).toContain(`data-diseno="${diseno}"`);
      expect(html).toContain("Ana Prueba López");
      expect(html).toContain("Clínica Ficticia");
      expect(html).toContain("Manejo de RPBI");
      expect(html).toContain("Vista previa · InariMex");
      expect(html).toContain(">AL<");
    });
  }

  it("sin marca de agua para el PDF pagado", () => {
    const html = renderToStaticMarkup(
      <PlantillaCv datos={datos} diseno="clasico" marcaDeAgua={false} />,
    );
    expect(html).not.toContain("Vista previa · InariMex");
  });

  it("escapa el texto del candidato (sin HTML libre)", () => {
    const html = renderToStaticMarkup(
      <PlantillaCv
        datos={{ ...datos, nombre: "<script>alert(1)</script>" }}
        diseno="moderno"
        marcaDeAgua
      />,
    );
    expect(html).not.toContain("<script>");
  });

  it("sin experiencia dice que busca su primer empleo", () => {
    const html = renderToStaticMarkup(
      <PlantillaCv datos={{ ...datos, experiencias: [] }} diseno="compacto" marcaDeAgua={false} />,
    );
    expect(html).toContain("Busco mi primer empleo.");
  });
});

it("no usa estilos en línea (la CSP de la app los bloquea)", () => {
  for (const diseno of ["clasico", "moderno", "compacto"] as const) {
    const html = renderToStaticMarkup(<PlantillaCv datos={datos} diseno={diseno} marcaDeAgua />);
    expect(html).not.toContain("style=");
  }
});
