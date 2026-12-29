import { describe, expect, it } from "vitest";
import { cuandoEs, duracion, textoParaCompartir } from "./entrevista-textos";

describe("textos de la entrevista (RF-43, RF-99)", () => {
  it("dice el día y la hora del centro de México", () => {
    expect(cuandoEs("2027-01-09T16:00:00Z")).toBe("Sábado 9 de enero, 10:00 a.m.");
    // En UTC ya es domingo.
    expect(cuandoEs("2027-01-10T01:30:00Z")).toBe("Sábado 9 de enero, 7:30 p.m.");
  });

  it.each([
    [30, "30 minutos"],
    [60, "1 hora"],
    [90, "1 hora y 30 minutos"],
    [120, "2 horas"],
  ])("%i minutos", (minutos, texto) => {
    expect(duracion(minutos)).toBe(texto);
  });

  const base = {
    modalidad: "presencial",
    iniciaEn: "2027-01-09T16:00:00Z",
    sucursal: "Neza",
    domicilio: "Calle Uno 1, Nezahualcóyotl",
    enlace: null,
    quienRecibe: "Laura",
  } as const;

  it("comparte puesto, empresa, cuándo, dónde y con quién", () => {
    expect(textoParaCompartir(base, "Enfermera", "Clínica")).toBe(
      [
        "Tengo una entrevista de trabajo y quiero que lo sepas.",
        "Puesto: Enfermera",
        "Empresa: Clínica",
        "Cuándo: Sábado 9 de enero, 10:00 a.m. (hora del centro de México)",
        "Dónde: Neza, Calle Uno 1, Nezahualcóyotl",
        "Me recibe: Laura",
      ].join("\n"),
    );
  });

  it("una videollamada lleva el enlace, y lo que falta no sale", () => {
    const texto = textoParaCompartir(
      {
        ...base,
        modalidad: "videollamada",
        enlace: "https://meet.example/abc",
        quienRecibe: null,
      },
      "Enfermera",
      "Clínica",
    );
    expect(texto).toContain("Dónde: Por videollamada: https://meet.example/abc");
    expect(texto).not.toContain("Me recibe");
    expect(texto).not.toContain("Neza");
  });
});
