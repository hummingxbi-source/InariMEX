import { describe, expect, it } from "vitest";
import { esquemaEncuesta, esquemaEncuestaFinal } from "./encuesta";

const completa = {
  seHizo: "si",
  comoSeAcordo: "si",
  comoSeAnuncio: "cambio_algo",
  conRespeto: "mas_o_menos",
  pidieronDinero: "no",
  seSintioSeguro: "si",
};

describe("la encuesta después de la entrevista (RF-101)", () => {
  it("si se hizo, van las seis", () => {
    expect(esquemaEncuesta.parse(completa)).toEqual({
      ...completa,
      comoSeAcordo: true,
      pidieronDinero: false,
      seSintioSeguro: true,
    });
  });

  it("dice cuáles faltan", () => {
    const { conRespeto: _, ...sinRespeto } = completa;
    const r = esquemaEncuesta.safeParse({ ...sinRespeto, pidieronDinero: "tal vez" });
    expect(r.error?.issues.map((i) => i.path.join("."))).toEqual(["conRespeto", "pidieronDinero"]);
    for (const seHizo of [undefined, "otra"]) {
      const sinPrimera = esquemaEncuesta.safeParse({ ...completa, seHizo });
      expect(sinPrimera.error?.issues[0]).toMatchObject({
        path: ["seHizo"],
        message: "Dinos si se hizo la entrevista",
      });
    }
  });

  it("si no se hizo, lo demás no se manda", () => {
    expect(esquemaEncuesta.parse({ ...completa, seHizo: "no_fui" })).toEqual({ seHizo: "no_fui" });
  });

  it("la de los 15 días es de Sí o No", () => {
    expect(esquemaEncuestaFinal.parse({ leRespondieron: "no" })).toEqual({ leRespondieron: false });
    expect(esquemaEncuestaFinal.safeParse({}).success).toBe(false);
  });
});
