import { describe, expect, it, vi } from "vitest";
import { NoEncontrado } from "../../../nucleo";
import type { RepositorioEntrevistasDelCandidato } from "../repositorios/entrevistas";
import type { DatosDeLaEntrevista } from "../tipos";
import { crearServicioEntrevistasDelCandidato, esquemaRespuestaEntrevista } from "./entrevistas";

const AHORA = Date.parse("2027-01-08T16:00:00Z");
const ID = "e2000000-0000-4000-8000-000000000001";

const entrevista = (cambios: Partial<DatosDeLaEntrevista> = {}): DatosDeLaEntrevista => ({
  id: "e1",
  modalidad: "presencial",
  iniciaEn: "2027-01-09T16:00:00Z",
  duracionMin: 30,
  sucursal: "Neza",
  domicilio: "Calle Uno 1",
  domicilioVerificado: true,
  enlace: null,
  quienRecibe: "Laura",
  indicaciones: null,
  estado: "propuesta",
  puedePedirCambio: true,
  enPausa: false,
  ...cambios,
});

function servicioCon(
  todas: DatosDeLaEntrevista[],
  respuesta: Awaited<ReturnType<RepositorioEntrevistasDelCandidato["responder"]>> = { ok: true },
) {
  const responder = vi.fn(async () => respuesta);
  const repo = { deLaPostulacion: async () => todas, responder };
  return { responder, servicio: crearServicioEntrevistasDelCandidato({ repo }) };
}

describe("en qué va una entrevista (RF-43)", () => {
  it.each([
    ["por confirmar", {}, "por_confirmar"],
    ["confirmada", { estado: "confirmada" }, "confirmada"],
    ["pidió otra hora", { estado: "cambio_pedido" }, "espera_otra_hora"],
    ["en pausa", { enPausa: true }, "en_pausa"],
    ["confirmada y en pausa", { estado: "confirmada", enPausa: true }, "en_pausa"],
    ["cancelada, aunque esté en pausa", { estado: "cancelada", enPausa: true }, "cancelada"],
    ["sin confirmar y llegó la hora", { iniciaEn: "2027-01-08T16:00:00Z" }, "paso"],
    [
      "confirmada y en curso",
      { estado: "confirmada", iniciaEn: "2027-01-08T15:40:00Z" },
      "confirmada",
    ],
    ["confirmada y ya terminó", { estado: "confirmada", iniciaEn: "2027-01-08T15:30:00Z" }, "paso"],
    ["realizada", { estado: "realizada" }, "paso"],
  ] as const)("%s", async (_nombre, cambios, momento) => {
    const { servicio } = servicioCon([entrevista(cambios)]);
    expect((await servicio.deLaPostulacion("p", AHORA))[0]?.momento).toBe(momento);
  });

  it("que la empresa anotó que no llegó, no se le manda", async () => {
    const { servicio } = servicioCon([entrevista({ estado: "no_se_presento" })]);
    const lista = await servicio.deLaPostulacion("p", AHORA);
    expect(lista[0]?.momento).toBe("paso");
    expect(JSON.stringify(lista)).not.toContain("no_se_presento");
  });

  it("primero la próxima; las terminadas, abajo", async () => {
    const { servicio } = servicioCon([
      entrevista({ id: "vieja", estado: "realizada", iniciaEn: "2027-01-02T16:00:00Z" }),
      entrevista({ id: "lejana", iniciaEn: "2027-01-20T16:00:00Z" }),
      entrevista({ id: "proxima", iniciaEn: "2027-01-10T16:00:00Z" }),
    ]);
    const orden = (await servicio.deLaPostulacion("p", AHORA)).map((e) => e.id);
    expect(orden).toEqual(["proxima", "lejana", "vieja"]);
  });
});

describe("la que falta confirmar, para el Inicio", () => {
  it("da la más próxima y no la confirmada, la que está en pausa ni la que ya pasó", async () => {
    const { servicio } = servicioCon([
      entrevista({ iniciaEn: "2027-01-12T16:00:00Z" }),
      entrevista({ iniciaEn: "2027-01-10T16:00:00Z" }),
      entrevista({ estado: "confirmada" }),
      entrevista({ enPausa: true }),
      entrevista({ iniciaEn: "2027-01-02T16:00:00Z" }),
    ]);
    expect(await servicio.porConfirmar(["p"], AHORA)).toEqual({
      postulacionId: "p",
      iniciaEn: "2027-01-10T16:00:00Z",
    });
    expect(await servicio.porConfirmar([], AHORA)).toBeNull();
  });
});

describe("contestar una entrevista", () => {
  const datos = { entrevistaId: ID, respuesta: "confirmada", nota: null } as const;

  it("confirma", async () => {
    const { servicio, responder } = servicioCon([]);
    expect(await servicio.responder(datos)).toBe("hecho");
    expect(responder).toHaveBeenCalledWith(ID, "confirmada", null);
  });

  it("la nota solo viaja al pedir otra hora", async () => {
    const { servicio, responder } = servicioCon([]);
    await servicio.responder({ ...datos, respuesta: "cambio_pedido", nota: "Después de las 3" });
    expect(responder).toHaveBeenLastCalledWith(ID, "cambio_pedido", "Después de las 3");
    await servicio.responder({ ...datos, respuesta: "cancelada", nota: "x" });
    expect(responder).toHaveBeenLastCalledWith(ID, "cancelada", null);
  });

  it("explica por qué no se pudo; una ajena da 404", async () => {
    const con = (motivo: "sin_permiso" | "transicion_invalida" | "empresa_pausada") =>
      servicioCon([], { ok: false, motivo }).servicio.responder(datos);
    expect(await con("transicion_invalida")).toBe("ya_cambio");
    expect(await con("empresa_pausada")).toBe("en_pausa");
    await expect(con("sin_permiso")).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("rechaza una respuesta que no existe, un id raro y una nota larga", () => {
    const mal = (cambios: object) =>
      esquemaRespuestaEntrevista.safeParse({ ...datos, ...cambios }).success;
    expect(mal({ respuesta: "realizada" })).toBe(false);
    expect(mal({ entrevistaId: "1" })).toBe(false);
    expect(mal({ nota: "a".repeat(301) })).toBe(false);
    expect(esquemaRespuestaEntrevista.parse({ ...datos, nota: "   " }).nota).toBeNull();
  });
});
