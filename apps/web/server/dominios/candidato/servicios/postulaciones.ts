import type { RespuestaDescarte } from "@inarimex/esquemas";
import { NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioPostulaciones } from "../repositorios/postulaciones";
import type {
  Cv,
  EstadoPostulacion,
  EventoPostulacion,
  PostulacionResumen,
  PreguntaDeVacante,
} from "../tipos";
import { calcularProgreso } from "./cv";
import type { ServicioDeVideo } from "./video";

/**
 * RF-33 · Postularme y RF-36 · Mis postulaciones (Parte A), sobre las funciones de C (D-026).
 * La base ya valida quién, la vacante, "una sola activa", la espera para volver y que se contesten
 * todas las preguntas; aquí van las reglas que la base todavía no tiene: el CV completo (RN-14) y el
 * video que pide la vacante (RN-16).
 */
export type DependenciasPostulaciones = {
  repo: RepositorioPostulaciones;
  /** null donde todavía no hay servicio de video (D-140): esas vacantes explican que falta poco. */
  video?: { servicio: ServicioDeVideo; candidatoId: string } | null;
};

export type ResultadoPostular =
  | { tipo: "enviada"; id: string }
  | { tipo: "cv_incompleto" }
  | { tipo: "pide_video" }
  | { tipo: "falta_video" }
  | { tipo: "no_disponible" }
  | { tipo: "ya_postulado" }
  | { tipo: "faltan_respuestas" }
  | { tipo: "espera"; desde: string };

export type PostulacionConHistorial = PostulacionResumen & { historial: EventoPostulacion[] };

/** El último mensaje que la empresa le escribió al candidato en esa postulación, si hay. */
export type MensajeDeEmpresa = { nota: string; fecha: string };
export type PostulacionConMensaje = PostulacionResumen & { mensaje: MensajeDeEmpresa | null };

/** Para la barra de pasos: Enviada (0), En revisión (1), Entrevista (2), Resultado (3). */
export function pasoDelProceso(estado: EstadoPostulacion): 0 | 1 | 2 | 3 {
  switch (estado) {
    case "enviada":
      return 0;
    case "vista":
    case "en_revision":
      return 1;
    case "entrevista":
      return 2;
    default:
      return 3;
  }
}

/** Contratado, descartado y retirada ya no cambian (D-026). */
const FINALES: readonly EstadoPostulacion[] = ["contratado", "descartado", "retirada"];

export const esFinal = (estado: EstadoPostulacion) => FINALES.includes(estado);

/** RN-17: quien retira su postulación puede volver 2 días después. La base repite la regla (D-130). */
export const ESPERA_PARA_VOLVER_MS = 2 * 24 * 60 * 60 * 1000;

/** Se puede retirar mientras no esté en un estado final (RN-17). */
export const sePuedeRetirar = (estado: EstadoPostulacion) => !esFinal(estado);

export function crearServicioPostulaciones({ repo, video = null }: DependenciasPostulaciones) {
  return {
    /** Se puede mandar el video que pide una vacante. */
    hayVideo: video !== null,

    /** Dónde subir el video de esta vacante, o null si no lo pide o todavía no se puede (RF-35). */
    async prepararVideo(vacante: { id: string; pideVideo: boolean }) {
      if (!video || !vacante.pideVideo) return null;
      return video.servicio.crearSubida({ candidatoId: video.candidatoId, vacanteId: vacante.id });
    },

    async postular(
      cv: Cv,
      vacante: { id: string; pideVideo: boolean },
      respuestas: RespuestaDescarte[] = [],
      videoUid: string | null = null,
    ): Promise<ResultadoPostular> {
      if (!calcularProgreso(cv).completo) return { tipo: "cv_incompleto" };
      // No se envía una postulación a la que le faltaría lo que la empresa pidió (RN-16).
      if (vacante.pideVideo) {
        if (!video) return { tipo: "pide_video" };
        const dueno = { candidatoId: video.candidatoId, vacanteId: vacante.id };
        const llego = videoUid !== null && (await video.servicio.confirmar(videoUid, dueno));
        if (!llego) return { tipo: "falta_video" };
        // PENDIENTE (C, D-140): `postularme` todavía no recibe el identificador del video, así que la
        // empresa no lo ve. Va junto con el servicio real; aquí solo se agrega el dato.
      }

      const r = await repo.postularme(vacante.id, respuestas);
      if (r.ok) return { tipo: "enviada", id: r.id };
      switch (r.motivo) {
        case "cv_incompleto":
          return { tipo: "cv_incompleto" };
        case "ya_postulado":
          return { tipo: "ya_postulado" };
        case "vacante_no_disponible":
          return { tipo: "no_disponible" };
        case "faltan_respuestas":
          return { tipo: "faltan_respuestas" };
        case "espera_para_volver":
          return { tipo: "espera", desde: r.desde };
        default:
          throw new Prohibido();
      }
    },

    /** Lo que la empresa pregunta antes de postularse (RN-15). */
    async preguntas(vacanteId: string): Promise<PreguntaDeVacante[]> {
      return repo.preguntas(vacanteId);
    },

    /** Todas, de la que cambió más reciente a la más vieja. */
    async listar(): Promise<PostulacionResumen[]> {
      return repo.listar();
    },

    /**
     * Todas, cada una con el último mensaje de la empresa. Las que tienen un mensaje más nuevo
     * van primero: es lo que el candidato tiene que ver (una invitación a entrevista).
     */
    async conMensajes(): Promise<PostulacionConMensaje[]> {
      const todas = await repo.listar();
      const eventos = await repo.eventos(todas.map((p) => p.id));
      const ultimo = new Map<string, MensajeDeEmpresa>();
      for (const e of eventos) {
        if (e.porEmpresa && e.nota) ultimo.set(e.postulacionId, { nota: e.nota, fecha: e.fecha });
      }
      const conMensaje = todas.map((p) => ({ ...p, mensaje: ultimo.get(p.id) ?? null }));
      const clave = (p: PostulacionConMensaje) => p.mensaje?.fecha ?? p.actualizadaEn;
      return conMensaje.sort((a, b) => clave(b).localeCompare(clave(a)));
    },

    /**
     * La postulación a una vacante, si ya se postuló (para el detalle de la vacante). Quien se retiró
     * y volvió tiene varias (D-130): cuenta la que no está retirada y, si no hay, la última retirada.
     */
    async deVacante(vacanteId: string): Promise<PostulacionResumen | null> {
      const suyas = (await repo.listar()).filter((p) => p.vacanteId === vacanteId);
      const vigente = suyas.find((p) => p.estado !== "retirada");
      if (vigente) return vigente;
      return suyas.sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0] ?? null;
    },

    /**
     * Desde cuándo puede volver a postularse quien retiró esta postulación (ISO). Sale del
     * historial, igual que en la base. null si no está retirada.
     */
    async vuelveDesde(p: Pick<PostulacionResumen, "id" | "estado">): Promise<string | null> {
      if (p.estado !== "retirada") return null;
      const retiro = (await repo.eventos([p.id])).findLast((e) => e.estado === "retirada");
      if (!retiro) return null;
      return new Date(Date.parse(retiro.fecha) + ESPERA_PARA_VOLVER_MS).toISOString();
    },

    /** Detalle con su línea de tiempo. Una ajena o inexistente da 404, sin distinguir. */
    async detalle(postulacionId: string): Promise<PostulacionConHistorial> {
      const p = (await repo.listar()).find((x) => x.id === postulacionId);
      if (!p) throw new NoEncontrado();
      return { ...p, historial: await repo.eventos([p.id]) };
    },

    /** Retirar (RN-17). Devuelve false si ya no se puede (llegó a un estado final). */
    async retirar(postulacionId: string): Promise<boolean> {
      const r = await repo.retirar(postulacionId);
      if (r.ok) return true;
      if (r.motivo === "transicion_invalida") return false;
      throw new NoEncontrado();
    },
  };
}

export type ServicioPostulaciones = ReturnType<typeof crearServicioPostulaciones>;
