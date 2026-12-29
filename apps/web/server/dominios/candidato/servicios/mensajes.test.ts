import { describe, expect, it, vi } from "vitest";
import { NoEncontrado } from "../../../nucleo";
import type { RepositorioMensajesDelCandidato, ResumenDeHilo } from "../repositorios/mensajes";
import type { EventoPostulacion, MensajeDelHilo, PostulacionResumen } from "../tipos";
import { crearServicioMensajesDelCandidato } from "./mensajes";

const postulacion = (id: string, actualizadaEn: string) =>
  ({ id, actualizadaEn }) as PostulacionResumen;
const evento = (postulacionId: string, nota: string | null, fecha: string, porEmpresa = true) =>
  ({ postulacionId, estado: "entrevista", nota, porEmpresa, fecha }) as EventoPostulacion;

function servicioCon({
  hilo = [],
  resumen = {},
  lista = [],
  eventos = [],
  envio = { ok: true },
}: {
  hilo?: MensajeDelHilo[];
  resumen?: Record<string, ResumenDeHilo>;
  lista?: PostulacionResumen[];
  eventos?: EventoPostulacion[];
  envio?: Awaited<ReturnType<RepositorioMensajesDelCandidato["enviar"]>>;
}) {
  const marcarLeidos = vi.fn(async () => {});
  const servicio = crearServicioMensajesDelCandidato({
    repo: {
      hilo: async () => hilo,
      enviar: async () => envio,
      marcarLeidos,
      resumen: async () => new Map(Object.entries(resumen)),
      sinLeer: async () => 2,
    },
    postulaciones: { listar: async () => lista, eventos: async () => eventos },
  });
  return { servicio, marcarLeidos };
}

const mensaje = (sinLeer: boolean): MensajeDelHilo => ({
  id: "m",
  mio: false,
  texto: "Hola",
  alertaContacto: false,
  sinLeer,
  fecha: "2026-12-28",
});

describe("el hilo con la empresa (RF-115)", () => {
  it("al abrirlo quedan leídos; si no hay nada nuevo, no escribe en la base", async () => {
    const nuevo = servicioCon({ hilo: [mensaje(false), mensaje(true)] });
    expect(await nuevo.servicio.abrir("p1")).toHaveLength(2);
    expect(nuevo.marcarLeidos).toHaveBeenCalledWith("p1");
    const visto = servicioCon({ hilo: [mensaje(false)] });
    await visto.servicio.abrir("p1");
    expect(visto.marcarLeidos).not.toHaveBeenCalled();
  });

  it("enviado, cerrado o de otra persona", async () => {
    expect(await servicioCon({}).servicio.enviar("p1", "Hola")).toBe("enviado");
    const cerrado = servicioCon({ envio: { ok: false, motivo: "hilo_cerrado" } });
    expect(await cerrado.servicio.enviar("p1", "Hola")).toBe("cerrado");
    const ajeno = servicioCon({ envio: { ok: false, motivo: "sin_permiso" } });
    await expect(ajeno.servicio.enviar("p1", "Hola")).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe("mis postulaciones con lo último que escribió la empresa (RF-36)", () => {
  it("gana lo más reciente entre el hilo y la nota, y va primero", async () => {
    const { servicio } = servicioCon({
      lista: [
        postulacion("nota", "2026-12-20"),
        postulacion("hilo", "2026-12-10"),
        postulacion("nada", "2026-12-21"),
      ],
      eventos: [
        evento("nota", "Te esperamos el jueves.", "2026-12-20"),
        evento("hilo", "Pasas a entrevista.", "2026-12-10"),
      ],
      resumen: { hilo: { texto: "¿Puedes el lunes?", fecha: "2026-12-22", sinLeer: true } },
    });
    const lista = await servicio.conMensajes();
    expect(lista.map((p) => [p.id, p.mensaje])).toEqual([
      ["hilo", { nota: "¿Puedes el lunes?", fecha: "2026-12-22", nuevo: true }],
      ["nada", null],
      ["nota", { nota: "Te esperamos el jueves.", fecha: "2026-12-20", nuevo: false }],
    ]);
  });

  it("una nota más nueva se ve, y sigue avisando del mensaje sin leer", async () => {
    const { servicio } = servicioCon({
      lista: [postulacion("p1", "2026-12-23")],
      eventos: [evento("p1", "Pasas a entrevista.", "2026-12-23")],
      resumen: { p1: { texto: "Hola", fecha: "2026-12-22", sinLeer: true } },
    });
    expect((await servicio.conMensajes())[0]?.mensaje).toEqual({
      nota: "Pasas a entrevista.",
      fecha: "2026-12-23",
      nuevo: true,
    });
  });

  it("un cambio sin nota o del propio candidato no cuenta", async () => {
    const { servicio } = servicioCon({
      lista: [postulacion("p1", "2026-12-20")],
      eventos: [evento("p1", null, "2026-12-19"), evento("p1", "Yo", "2026-12-20", false)],
    });
    expect((await servicio.conMensajes())[0]?.mensaje).toBeNull();
  });
});
