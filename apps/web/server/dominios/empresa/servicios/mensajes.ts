import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RechazoMensaje, RepositorioMensajes } from "../repositorios/mensajes";
import type { MensajeHilo, Vacante } from "../tipos";

/**
 * RF-115 · Hilo de mensajes por postulación (Parte B). La base valida quién escribe, el filtro de
 * contacto (avisa, no bloquea) y las pausas; aquí se traduce a un mensaje claro.
 */
export type DependenciasMensajes = {
  repo: RepositorioMensajes;
  vacantePropia: (usuarioId: string, vacanteId: string) => Promise<Vacante>;
  postulacionDeVacante: (postulacionId: string, vacanteId: string) => Promise<void>;
};

const MENSAJE: Record<RechazoMensaje, string> = {
  sin_permiso: "No encontramos esa postulación.",
  hilo_cerrado: "Este hilo está cerrado: la persona se retiró o la vacante está en pausa.",
  mensaje_largo: "El mensaje puede tener hasta 2000 caracteres.",
  mensaje_vacio: "Escribe un mensaje.",
};

export function crearServicioMensajes({
  repo,
  vacantePropia,
  postulacionDeVacante,
}: DependenciasMensajes) {
  return {
    async hilo(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
    ): Promise<MensajeHilo[]> {
      await vacantePropia(usuarioId, vacanteId);
      await postulacionDeVacante(postulacionId, vacanteId);
      const mensajes = await repo.deLaPostulacion(postulacionId, usuarioId);
      // Abrir el hilo marca como leídos los del candidato.
      await repo.marcarLeidos(postulacionId);
      return mensajes;
    },

    async enviar(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
      texto: string,
    ): Promise<void> {
      await vacantePropia(usuarioId, vacanteId);
      await postulacionDeVacante(postulacionId, vacanteId);
      const r = await repo.enviar(postulacionId, texto);
      if (!r.ok) {
        if (r.motivo === "sin_permiso") throw new NoEncontrado();
        throw new EntradaInvalida({ texto: MENSAJE[r.motivo] });
      }
    },
  };
}

export type ServicioMensajes = ReturnType<typeof crearServicioMensajes>;
