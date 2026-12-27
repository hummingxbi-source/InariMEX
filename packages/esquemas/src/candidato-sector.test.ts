import { describe, expect, it } from "vitest";
import {
  camposSectorCvDe,
  esquemaCvEscuelas,
  esquemaCvRestaurantes,
  esquemaCvSalud,
} from "./candidato-sector";
import { esquemaCamposEscuelas, esquemaCamposRestaurantes, esquemaCamposSalud } from "./empresa";

const mensaje = (r: { error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe("campos por sector del CV (D-134)", () => {
  it("todo es opcional en los tres sectores", () => {
    expect(esquemaCvSalud.parse({})).toEqual({ guardias: false, esquemaGuardia: [], area: [] });
    expect(esquemaCvRestaurantes.parse({})).toEqual({
      apertura: false,
      cierre: false,
      turnoPartido: false,
      area: [],
    });
    expect(esquemaCvEscuelas.parse({})).toEqual({ nivel: [], materia: [], horasLibres: null });
  });

  it("salud: elegir un esquema de guardia dice que cubre guardias", () => {
    expect(
      esquemaCvSalud.parse({ esquemaGuardia: ["12x36", "12x36"], area: ["urgencias"] }),
    ).toEqual({ guardias: true, esquemaGuardia: ["12x36"], area: ["urgencias"] });
    expect(esquemaCvSalud.safeParse({ esquemaGuardia: ["24x24"] }).success).toBe(false);
    expect(esquemaCvSalud.safeParse({ area: ["cocina"] }).success).toBe(false);
  });

  it("escuelas: limpia las materias y revisa las horas libres", () => {
    const d = esquemaCvEscuelas.parse({
      nivel: ["primaria"],
      materia: "Matemáticas,  matemáticas , Español,",
      horasLibres: "20",
    });
    expect(d).toEqual({
      nivel: ["primaria"],
      materia: ["Matemáticas", "Español"],
      horasLibres: 20,
    });
    for (const horasLibres of ["0", "73", "2.5", "muchas"])
      expect(mensaje(esquemaCvEscuelas.safeParse({ horasLibres }))).toContain("de 1 a 72");
    const once = Array.from({ length: 11 }, (_, i) => `Materia ${i}`).join(",");
    expect(mensaje(esquemaCvEscuelas.safeParse({ materia: once }))).toContain("10 materias");
  });

  it.each([
    ["salud", { esquemaGuardia: ["otra"], area: ["farmacia"] }],
    ["restaurantes", { cierre: "on", area: ["barra", "piso"] }],
    ["escuelas", { nivel: ["preescolar"], materia: "Inglés", horasLibres: "12" }],
  ] as const)("%s: lo guardado se vuelve a leer igual", (sector, formulario) => {
    const guardado = camposSectorCvDe(sector).parse(formulario);
    expect(camposSectorCvDe(sector).parse(JSON.parse(JSON.stringify(guardado)))).toEqual(guardado);
  });

  it("usa las mismas claves que la vacante en lo que se compara", () => {
    expect(esquemaCamposSalud.parse({})).toHaveProperty("guardias");
    expect(esquemaCamposSalud.parse({})).toHaveProperty("esquemaGuardia");
    expect(esquemaCamposRestaurantes.parse({})).toHaveProperty("turnoPartido");
    const escuela = esquemaCamposEscuelas.parse({ nivel: "primaria" });
    expect(escuela).toHaveProperty("nivel");
    expect(escuela).toHaveProperty("materia");
  });
});
