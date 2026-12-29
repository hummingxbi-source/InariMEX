import { NoEncontrado } from "../../../nucleo";
import type { RepositorioMensajesDelCandidato } from "../repositorios/mensajes";
import type { RepositorioPostulaciones } from "../repositorios/postulaciones";
import type { MensajeDelHilo, PostulacionResumen } from "../tipos";

/**
 * RF-115 · Mensajes con la empresa, un hilo por postulación (D-183). La base valida de quién es, si el
 * hilo sigue abierto y si el texto parece traer un contacto (avisa, no bloquea).
 */
export type DependenciasMensajes = {
  repo: RepositorioMensajesDelCandidato;
  postulaciones: Pick<RepositorioPostulaciones, "listar" | "eventos">;
};

/** Lo último que la empresa le escribió: un mensaje del hilo o la nota al mover su proceso. */
export type MensajeDeEmpresa = {
  nota: string;
  fecha: string;
  /** Hay mensajes del hilo sin leer. Una nota no cuenta: de cada cambio ya avisa la campana. */
  nuevo: boolean;
};
export type PostulacionConMensaje = PostulacionResumen & { mensaje: MensajeDeEmpresa | null };

export function crearServicioMensajesDelCandidato({ repo, postulaciones }: DependenciasMensajes) {
  return {
    /** Los mensajes de una postulación suya. Al abrirlos quedan leídos. */
    async abrir(postulacionId: string): Promise<MensajeDelHilo[]> {
      const hilo = await repo.hilo(postulacionId);
      if (hilo.some((m) => m.sinLeer)) await repo.marcarLeidos(postulacionId);
      return hilo;
    },

    /** "cerrado": se retiró, o la vacante está en pausa por seguridad. Una ajena da 404. */
    async enviar(postulacionId: string, texto: string): Promise<"enviado" | "cerrado"> {
      const r = await repo.enviar(postulacionId, texto);
      if (r.ok) return "enviado";
      if (r.motivo === "sin_permiso") throw new NoEncontrado();
      return "cerrado";
    },

    async sinLeer(): Promise<number> {
      return repo.sinLeer();
    },

    /**
     * Todas sus postulaciones, cada una con lo último que le escribió la empresa. Las que tienen algo
     * más nuevo van primero: es lo que el candidato tiene que ver.
     */
    async conMensajes(): Promise<PostulacionConMensaje[]> {
      const [todas, hilos] = await Promise.all([postulaciones.listar(), repo.resumen()]);
      const notas = new Map<string, { nota: string; fecha: string }>();
      for (const e of await postulaciones.eventos(todas.map((p) => p.id))) {
        if (e.porEmpresa && e.nota) notas.set(e.postulacionId, { nota: e.nota, fecha: e.fecha });
      }
      const ultimo = (id: string): MensajeDeEmpresa | null => {
        const nota = notas.get(id);
        const hilo = hilos.get(id);
        if (hilo && (!nota || hilo.fecha >= nota.fecha)) {
          return { nota: hilo.texto, fecha: hilo.fecha, nuevo: hilo.sinLeer };
        }
        return nota ? { ...nota, nuevo: hilo?.sinLeer ?? false } : null;
      };
      const clave = (p: PostulacionConMensaje) => p.mensaje?.fecha ?? p.actualizadaEn;
      return todas
        .map((p) => ({ ...p, mensaje: ultimo(p.id) }))
        .sort((a, b) => clave(b).localeCompare(clave(a)));
    },
  };
}
