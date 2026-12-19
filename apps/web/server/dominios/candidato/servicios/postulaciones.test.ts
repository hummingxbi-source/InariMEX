import { describe, expect, it } from "vitest";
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

function repoFalso(opciones: { postular?: MotivoRechazo; retirar?: MotivoRechazo } = {}) {
  const llamadas: string[] = [];
  const eventos: EventoPostulacion[] = [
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
    async postularme(id) {
      llamadas.push(`postularme:${id}`);
      return opciones.postular ? { ok: false, motivo: opciones.postular } : { ok: true, id: "p9" };
    },
    async listar() {
      return [resumen(), resumen({ id: "p2", vacanteId: "v2", estado: "contratado" })];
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

  it("con el CV incompleto ni siquiera llama a la base", async () => {
    const { repo, llamadas } = repoFalso();
    const r = await crearServicioPostulaciones({ repo }).postular(
      { ...completo, formaciones: [] },
      { id: "v1", pideVideo: false },
    );
    expect(r).toEqual({ tipo: "cv_incompleto" });
    expect(llamadas).toEqual([]);
  });

  it("si la vacante pide video, todavía no se envía (RN-16 pendiente)", async () => {
    const { repo, llamadas } = repoFalso();
    const r = await crearServicioPostulaciones({ repo }).postular(completo, {
      id: "v1",
      pideVideo: true,
    });
    expect(r).toEqual({ tipo: "pide_video" });
    expect(llamadas).toEqual([]);
  });

  it("traduce los rechazos de la base", async () => {
    const casos = [
      ["ya_postulado", "ya_postulado"],
      ["vacante_no_disponible", "no_disponible"],
      ["cv_incompleto", "cv_incompleto"],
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
