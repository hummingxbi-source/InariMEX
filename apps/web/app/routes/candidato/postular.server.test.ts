import { campoDeRespuesta } from "@inarimex/esquemas";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EntradaInvalida } from "../../../server/nucleo";
import { enviarPostulacion } from "./postular.server";

// RF-33 y RN-15 · Lo que pasa al tocar "Postularme", con el dominio simulado.

const base = vi.hoisted(() => ({
  vacantes: [{ id: "v1", pideVideo: false }],
  preguntas: [] as { id: string; texto: string }[],
  hayVideo: true,
  postular: vi.fn(),
}));

vi.mock("./acceso.server", () => ({
  vacanteDelCandidato: async (_r: Request, _e: object, _a: object, id: string) => ({
    cv: {},
    vacante: base.vacantes.find((v) => v.id === id) ?? null,
  }),
  postulacionesDelCandidato: () => ({
    hayVideo: base.hayVideo,
    preguntas: async () => base.preguntas,
    postular: base.postular,
  }),
}));

const acceso = {
  usuario: { id: "ana" },
  encabezados: new Headers(),
} as unknown as Parameters<typeof enviarPostulacion>[2];
const env = {
  LIMITE_POSTULAR: { limit: async () => ({ success: true }) },
} as unknown as Env;

function enviar(datos: Record<string, string>, vacanteId = "v1") {
  const cuerpo = new FormData();
  for (const [clave, valor] of Object.entries(datos)) cuerpo.set(clave, valor);
  const request = new Request("https://app.inarimex.test/", { method: "POST", body: cuerpo });
  return enviarPostulacion(request, env, acceso, vacanteId);
}

beforeEach(() => {
  base.preguntas = [];
  base.hayVideo = true;
  base.vacantes = [{ id: "v1", pideVideo: false }];
  base.postular.mockReset().mockResolvedValue({ tipo: "enviada", id: "p9" });
});

describe("enviarPostulacion", () => {
  it("sin preguntas, un toque basta", async () => {
    const r = (await enviar({})) as Response;
    expect(r.headers.get("Location")).toBe("/candidato/postulaciones/p9?nueva=1");
    expect(base.postular).toHaveBeenCalledWith({}, base.vacantes[0], []);
  });

  it("con preguntas y desde el detalle, lleva a contestarlas sin enviar nada", async () => {
    base.preguntas = [{ id: "a", texto: "¿Tienes cédula?" }];
    const r = (await enviar({})) as Response;
    expect(r.headers.get("Location")).toBe("/candidato/vacantes/v1/postularme");
    expect(base.postular).not.toHaveBeenCalled();
  });

  it("en la revisión, dice cuál falta y no envía nada", async () => {
    base.preguntas = [
      { id: "a", texto: "¿Tienes cédula?" },
      { id: "b", texto: "¿Puedes empezar pronto?" },
    ];
    const error = await enviar({ revision: "1", [campoDeRespuesta("a")]: "si" }).catch((e) => e);
    expect(error).toBeInstanceOf(EntradaInvalida);
    expect(Object.keys((error as EntradaInvalida).campos)).toEqual([campoDeRespuesta("b")]);
    expect(base.postular).not.toHaveBeenCalled();
  });

  it("con todas contestadas, las manda", async () => {
    base.preguntas = [{ id: "a", texto: "¿Tienes cédula?" }];
    await enviar({ revision: "1", [campoDeRespuesta("a")]: "no" });
    expect(base.postular).toHaveBeenCalledWith({}, base.vacantes[0], [
      { preguntaId: "a", respuesta: false },
    ]);
  });

  it("si la empresa cambió sus preguntas mientras tanto, regresa a contestarlas", async () => {
    base.postular.mockResolvedValue({ tipo: "faltan_respuestas" });
    const r = (await enviar({ revision: "1" })) as Response;
    expect(r.headers.get("Location")).toBe("/candidato/vacantes/v1/postularme");
  });

  it("si pide video, desde el detalle lleva a grabarlo; donde no hay servicio, lo explica", async () => {
    base.vacantes = [{ id: "v1", pideVideo: true }];
    const r = (await enviar({})) as Response;
    expect(r.headers.get("Location")).toBe("/candidato/vacantes/v1/postularme");
    base.hayVideo = false;
    base.postular.mockResolvedValue({ tipo: "pide_video" });
    expect(((await enviar({})) as { data: unknown }).data).toEqual({
      rechazo: "pide_video",
      espera: null,
    });
  });

  it("con el video arriba se envía, y el navegador no dice cuál es (D-129)", async () => {
    base.vacantes = [{ id: "v1", pideVideo: true }];
    await enviar({ revision: "1", video: "a".repeat(32) });
    expect(base.postular).toHaveBeenCalledExactlyOnceWith({}, base.vacantes[0], []);
  });

  it("si la base no encuentra el video, lo explica sin salir de la revisión", async () => {
    base.vacantes = [{ id: "v1", pideVideo: true }];
    base.postular.mockResolvedValue({ tipo: "falta_video" });
    const r = (await enviar({ revision: "1" })) as { data: unknown; init: ResponseInit };
    expect(r.init.status).toBe(409);
    expect(r.data).toEqual({ rechazo: "falta_video", espera: null });
  });

  it("una vacante que ya no se ve no se manda a la base", async () => {
    const r = (await enviar({}, "otra")) as { data: unknown; init: ResponseInit };
    expect(r.init.status).toBe(409);
    expect(r.data).toEqual({ rechazo: "no_disponible", espera: null });
    expect(base.postular).not.toHaveBeenCalled();
  });
});
