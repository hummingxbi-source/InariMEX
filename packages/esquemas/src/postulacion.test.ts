import { describe, expect, it } from "vitest";
import { campoDeRespuesta, esquemaRespuestasDescarte } from "./postulacion";

describe("respuestas a las preguntas de la empresa (RN-15)", () => {
  const esquema = esquemaRespuestasDescarte(["p1", "p2"]);

  it("van todas, en el orden de la vacante", () => {
    expect(
      esquema.parse({ [campoDeRespuesta("p2")]: "no", [campoDeRespuesta("p1")]: "si" }),
    ).toEqual([
      { preguntaId: "p1", respuesta: true },
      { preguntaId: "p2", respuesta: false },
    ]);
  });

  it.each([
    ["sin contestar", {}],
    ["con otra cosa", { [campoDeRespuesta("p2")]: "tal vez" }],
  ])("una %s dice cuál falta", (_, segunda) => {
    const r = esquema.safeParse({ [campoDeRespuesta("p1")]: "si", ...segunda });
    expect(r.error?.issues.map((i) => i.path.join("."))).toEqual([campoDeRespuesta("p2")]);
  });

  it("ignora las de otra vacante", () => {
    const r = esquema.parse({
      [campoDeRespuesta("p1")]: "si",
      [campoDeRespuesta("p2")]: "si",
      [campoDeRespuesta("ajena")]: "si",
    });
    expect(r.map((x) => x.preguntaId)).toEqual(["p1", "p2"]);
  });
});
