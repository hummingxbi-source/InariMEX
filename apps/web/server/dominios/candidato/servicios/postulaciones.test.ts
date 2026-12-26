import { describe, expect, it, vi } from "vitest";
import { NoEncontrado, Prohibido } from "../../../nucleo";
import type { MotivoRechazo, RepositorioPostulaciones } from "../repositorios/postulaciones";
import type { Cv, EventoPostulacion, PostulacionResumen } from "../tipos";
import {
  crearServicioPostulaciones,
  esFinal,
  pasoDelProceso,
  sePuedeRetirar,
} from "./postulaciones";

const completo = {
  nombre: "Ana",
  celular: "5512345678",
  municipio: "Toluca",
  sector: "salud",
  puestoDeseado: "Enfermera",
  sinExperiencia: true,
  experiencias: [],
  formaciones: [{ id: "f", grado: "tecnico", escuela: "Escuela Ficticia" }],
  certificaciones: [],
  turnos: ["matutino"],
  disponibilidad: "inmediata",
  trasladoMin: 30,
  habilidades: [],
} as unknown as Cv;

const resumen = (cambios: Partial<PostulacionResumen> = {}): PostulacionResumen => ({
  id: "p1",
  vacanteId: "v1",
  estado: "enviada",
  coincidencia: 85,
  creadaEn: "2026-12-08T10:00:00Z",
  actualizadaEn: "2026-12-08T10:00:00Z",
  titulo: "Auxiliar de enfermería",
  empresaNombre: "Clínica Ficticia",
  municipio: "Toluca",
  sueldoMin: 10000,
  sueldoMax: 12000,
  turno: "matutino",
  vacanteAbierta: true,
  ...cambios,
});

type SinFecha = Exclude<MotivoRechazo, "espera_para_volver">;

function repoFalso(
  opciones: {
    postular?: SinFecha;
    espera?: string;
    retirar?: MotivoRechazo;
    lista?: PostulacionResumen[];
    eventos?: EventoPostulacion[];
  } = {},
) {
  const llamadas: string[] = [];
  const eventos: EventoPostulacion[] = opciones.eventos ?? [
    { postulacionId: "p1", estado: "enviada", nota: null, porEmpresa: false, fecha: "2026-12-08" },
    { postulacionId: "p1", estado: "vista", nota: null, porEmpresa: true, fecha: "2026-12-09" },
    {
      postulacionId: "p2",
      estado: "entrevista",
      nota: "Te esperamos el jueves a las 10:00.",
      porEmpresa: true,
      fecha: "2026-12-10",
    },
    {
      postulacionId: "p2",
      estado: "contratado",
      nota: null,
      porEmpresa: true,
      fecha: "2026-12-11",
    },
  ];
  const repo: RepositorioPostulaciones = {
    async postularme(id, respuestas) {
      llamadas.push([`postularme:${id}`, ...respuestas.map((r) => r.respuesta)].join(","));
      if (opciones.espera) {
        return { ok: false, motivo: "espera_para_volver", desde: opciones.espera };
      }
      return opciones.postular ? { ok: false, motivo: opciones.postular } : { ok: true, id: "p9" };
    },
    async preguntas() {
      return [{ id: "a", texto: "¿Tienes cédula?" }];
    },
    async listar() {
      return (
        opciones.lista ?? [resumen(), resumen({ id: "p2", vacanteId: "v2", estado: "contratado" })]
      );
    },
    async eventos(ids) {
      return eventos.filter((e) => ids.includes(e.postulacionId));
    },
    async retirar(id) {
      llamadas.push(`retirar:${id}`);
      return opciones.retirar ? { ok: false, motivo: opciones.retirar } : { ok: true };
    },
  };
  return { repo, llamadas };
}

describe("postularme (RF-33)", () => {
  it("con el CV completo se postula y devuelve el id", async () => {
    const { repo, llamadas } = repoFalso();
    const r = await crearServicioPostulaciones({ repo }).postular(completo, {
      id: "v1",
      pideVideo: false,
    });
    expect(r).toEqual({ tipo: "enviada", id: "p9" });
    expect(llamadas).toEqual(["postularme:v1"]);
  });

  it("manda las respuestas a las preguntas de la empresa (RN-15)", async () => {
    const { repo, llamadas } = repoFalso();
    const r = await crearServicioPostulaciones({ repo }).postular(
      completo,
      { id: "v1", pideVideo: false },
      [
        { preguntaId: "a", respuesta: true },
        { preguntaId: "b", respuesta: false },
      ],
    );
    expect(r.tipo).toBe("enviada");
    expect(llamadas).toEqual(["postularme:v1,true,false"]);
  });

  it("con el CV incompleto ni siquiera llama a la base", async () => {
    const { repo, llamadas } = repoFalso();
    const r = await crearServicioPostulaciones({ repo }).postular(
      { ...completo, formaciones: [] },
      { id: "v1", pideVideo: false },
    );
    expect(r).toEqual({ tipo: "cv_incompleto" });
    expect(llamadas).toEqual([]);
  });

  describe("si la vacante pide video (RN-16)", () => {
    const VACANTE = { id: "v1", pideVideo: true };
    const UID = "a".repeat(32);
    const conVideo = (llego: boolean) => {
      const { repo, llamadas } = repoFalso();
      const servicio = {
        crearSubida: vi.fn(async () => ({ uid: UID, url: "/subir" })),
        confirmar: vi.fn(async () => llego),
      };
      const s = crearServicioPostulaciones({ repo, video: { servicio, candidatoId: "ana" } });
      return { s, servicio, llamadas };
    };

    it("sin servicio de video no se envía ni se puede subir", async () => {
      const { repo, llamadas } = repoFalso();
      const s = crearServicioPostulaciones({ repo });
      expect(s.hayVideo).toBe(false);
      expect(await s.postular(completo, VACANTE, [], UID)).toEqual({ tipo: "pide_video" });
      expect(await s.prepararVideo(VACANTE)).toBeNull();
      expect(llamadas).toEqual([]);
    });

    it("sin video no se envía", async () => {
      const { s, servicio, llamadas } = conVideo(true);
      expect(await s.postular(completo, VACANTE)).toEqual({ tipo: "falta_video" });
      expect(servicio.confirmar).not.toHaveBeenCalled();
      expect(llamadas).toEqual([]);
    });

    it("con un video que no llegó, ajeno o de otra vacante, no se envía", async () => {
      const { s, servicio, llamadas } = conVideo(false);
      expect(await s.postular(completo, VACANTE, [], UID)).toEqual({ tipo: "falta_video" });
      expect(servicio.confirmar).toHaveBeenCalledWith(UID, { candidatoId: "ana", vacanteId: "v1" });
      expect(llamadas).toEqual([]);
    });

    it("con su video, se envía", async () => {
      const { s } = conVideo(true);
      expect(await s.postular(completo, VACANTE, [], UID)).toEqual({ tipo: "enviada", id: "p9" });
    });

    it("solo da dónde subirlo si la vacante lo pide", async () => {
      const { s, servicio } = conVideo(true);
      expect(await s.prepararVideo({ id: "v2", pideVideo: false })).toBeNull();
      expect(await s.prepararVideo(VACANTE)).toEqual({ uid: UID, url: "/subir" });
      expect(servicio.crearSubida).toHaveBeenCalledExactlyOnceWith({
        candidatoId: "ana",
        vacanteId: "v1",
      });
    });
  });

  it("traduce los rechazos de la base", async () => {
    const casos = [
      ["ya_postulado", "ya_postulado"],
      ["vacante_no_disponible", "no_disponible"],
      ["cv_incompleto", "cv_incompleto"],
      ["faltan_respuestas", "faltan_respuestas"],
    ] as const;
    for (const [motivo, tipo] of casos) {
      const { repo } = repoFalso({ postular: motivo });
      const r = await crearServicioPostulaciones({ repo }).postular(completo, {
        id: "v1",
        pideVideo: false,
      });
      expect(r.tipo).toBe(tipo);
    }
  });

  it("si la base dice que no es candidato, es prohibido", async () => {
    const { repo } = repoFalso({ postular: "sin_permiso" });
    await expect(
      crearServicioPostulaciones({ repo }).postular(completo, { id: "v1", pideVideo: false }),
    ).rejects.toBeInstanceOf(Prohibido);
  });
});

describe("volver a postularse (RN-17, D-130)", () => {
  const VACANTE = { id: "v1", pideVideo: false };
  const retiradaEl = (fecha: string): EventoPostulacion => ({
    postulacionId: "p1",
    estado: "retirada",
    nota: null,
    porEmpresa: false,
    fecha,
  });

  it("si la base pide esperar, dice desde cuándo", async () => {
    const { repo } = repoFalso({ espera: "2027-01-07T16:30:00Z" });
    expect(await crearServicioPostulaciones({ repo }).postular(completo, VACANTE)).toEqual({
      tipo: "espera",
      desde: "2027-01-07T16:30:00Z",
    });
  });

  it("puede volver 48 horas después de retirarla, no desde que se postuló", async () => {
    const { repo } = repoFalso({
      eventos: [
        { ...retiradaEl("2027-01-01T10:00:00Z"), estado: "enviada" },
        retiradaEl("2027-01-05T16:30:00.250+00:00"),
      ],
    });
    const s = crearServicioPostulaciones({ repo });
    expect(await s.vuelveDesde({ id: "p1", estado: "retirada" })).toBe("2027-01-07T16:30:00.250Z");
  });

  it("descartada, contratada o en proceso: no se vuelve", async () => {
    const { repo } = repoFalso({ eventos: [retiradaEl("2020-01-01T00:00:00Z")] });
    const s = crearServicioPostulaciones({ repo });
    for (const estado of ["descartado", "contratado", "enviada", "entrevista"] as const) {
      expect(await s.vuelveDesde({ id: "p1", estado })).toBeNull();
    }
  });

  const retirada = resumen({ id: "vieja", estado: "retirada", creadaEn: "2027-01-01T10:00:00Z" });
  const otra = resumen({ id: "reciente", estado: "retirada", creadaEn: "2027-01-10T10:00:00Z" });

  it.each(["enviada", "descartado", "contratado"] as const)(
    "con una retirada y una %s de la misma vacante, el detalle usa la que no está retirada",
    async (estado) => {
      const nueva = resumen({ id: "nueva", estado, creadaEn: "2027-01-05T10:00:00Z" });
      const { repo } = repoFalso({ lista: [retirada, nueva] });
      expect((await crearServicioPostulaciones({ repo }).deVacante("v1"))?.id).toBe("nueva");
    },
  );

  it("si solo hay retiradas, usa la más reciente", async () => {
    const { repo } = repoFalso({ lista: [retirada, otra] });
    expect((await crearServicioPostulaciones({ repo }).deVacante("v1"))?.id).toBe("reciente");
  });

  it("la lista enseña las dos, cada una con su estado", async () => {
    const nueva = resumen({ id: "nueva", creadaEn: "2027-01-05T10:00:00Z" });
    const { repo } = repoFalso({ lista: [nueva, retirada], eventos: [] });
    const lista = await crearServicioPostulaciones({ repo }).conMensajes();
    expect(lista.map((p) => [p.id, p.estado])).toEqual([
      ["nueva", "enviada"],
      ["vieja", "retirada"],
    ]);
  });
});

describe("mis postulaciones (RF-36)", () => {
  it("el detalle trae su línea de tiempo", async () => {
    const { repo } = repoFalso();
    const d = await crearServicioPostulaciones({ repo }).detalle("p1");
    expect(d.titulo).toBe("Auxiliar de enfermería");
    expect(d.historial.map((e) => e.estado)).toEqual(["enviada", "vista"]);
  });

  it("una postulación ajena o que no existe da 404", async () => {
    const { repo } = repoFalso();
    await expect(crearServicioPostulaciones({ repo }).detalle("otra")).rejects.toBeInstanceOf(
      NoEncontrado,
    );
  });

  it("encuentra la postulación de una vacante", async () => {
    const { repo } = repoFalso();
    const s = crearServicioPostulaciones({ repo });
    expect((await s.deVacante("v2"))?.id).toBe("p2");
    expect(await s.deVacante("v3")).toBeNull();
  });

  it("retirar: sí, ya no se puede, o no es tuya", async () => {
    expect(await crearServicioPostulaciones(repoFalso()).retirar("p1")).toBe(true);
    expect(
      await crearServicioPostulaciones(repoFalso({ retirar: "transicion_invalida" })).retirar("p1"),
    ).toBe(false);
    await expect(
      crearServicioPostulaciones(repoFalso({ retirar: "sin_permiso" })).retirar("p1"),
    ).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("estados finales y cuándo se puede retirar", () => {
    expect(["contratado", "descartado", "retirada"].every((e) => esFinal(e as never))).toBe(true);
    expect(sePuedeRetirar("entrevista")).toBe(true);
    expect(sePuedeRetirar("contratado")).toBe(false);
  });
});

describe("mis postulaciones con el mensaje de la empresa", () => {
  it("toma el último mensaje con texto de la empresa y la pone primero", async () => {
    const { repo } = repoFalso();
    const lista = await crearServicioPostulaciones({ repo }).conMensajes();
    expect(lista.map((p) => p.id)).toEqual(["p2", "p1"]);
    expect(lista[0]?.mensaje).toEqual({
      nota: "Te esperamos el jueves a las 10:00.",
      fecha: "2026-12-10",
    });
    expect(lista[1]?.mensaje).toBeNull();
  });

  it("un cambio sin mensaje o del propio candidato no cuenta como mensaje", async () => {
    const { repo } = repoFalso();
    const [, p1] = await crearServicioPostulaciones({ repo }).conMensajes();
    expect(p1?.mensaje).toBeNull();
  });

  it("cada estado cae en su paso de la barra", () => {
    expect(pasoDelProceso("enviada")).toBe(0);
    expect(pasoDelProceso("vista")).toBe(1);
    expect(pasoDelProceso("en_revision")).toBe(1);
    expect(pasoDelProceso("entrevista")).toBe(2);
    expect(pasoDelProceso("contratado")).toBe(3);
    expect(pasoDelProceso("descartado")).toBe(3);
  });
});
