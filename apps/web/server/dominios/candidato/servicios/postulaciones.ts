import { NoEncontrado, Prohibido } from "../../../nucleo";
import type { RepositorioPostulaciones } from "../repositorios/postulaciones";
import type { Cv, EstadoPostulacion, EventoPostulacion, PostulacionResumen } from "../tipos";
import { calcularProgreso } from "./cv";

/**
 * RF-33 · Postularme y RF-36 · Mis postulaciones (Parte A), sobre las funciones de C (D-026).
 * La base ya valida quién, la vacante y "una sola vez"; aquí van las reglas que la base todavía
 * no tiene: el CV completo (RN-14) y el video que pide la vacante (RN-16, aún no se puede grabar).
 */
export type DependenciasPostulaciones = { repo: RepositorioPostulaciones };

export type ResultadoPostular =
  | { tipo: "enviada"; id: string }
  | { tipo: "cv_incompleto" }
  | { tipo: "pide_video" }
  | { tipo: "no_disponible" }
  | { tipo: "ya_postulado" };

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

/** Se puede retirar mientras no esté en un estado final (RN-17). */
export const sePuedeRetirar = (estado: EstadoPostulacion) => !esFinal(estado);

export function crearServicioPostulaciones({ repo }: DependenciasPostulaciones) {
  return {
    async postular(
      cv: Cv,
      vacante: { id: string; pideVideo: boolean },
    ): Promise<ResultadoPostular> {
      if (!calcularProgreso(cv).completo) return { tipo: "cv_incompleto" };
      // PENDIENTE (RN-16): grabar el video con Cloudflare Stream (C). Mientras, no se envía una
      // postulación a la que le faltaría lo que la empresa pidió.
      if (vacante.pideVideo) return { tipo: "pide_video" };

      const r = await repo.postularme(vacante.id);
      if (r.ok) return { tipo: "enviada", id: r.id };
      switch (r.motivo) {
        case "cv_incompleto":
          return { tipo: "cv_incompleto" };
        case "ya_postulado":
          return { tipo: "ya_postulado" };
        case "vacante_no_disponible":
          return { tipo: "no_disponible" };
        default:
          throw new Prohibido();
      }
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

    /** La postulación a una vacante, si ya se postuló (para el detalle de la vacante). */
    async deVacante(vacanteId: string): Promise<PostulacionResumen | null> {
      return (await repo.listar()).find((p) => p.vacanteId === vacanteId) ?? null;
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
