import type { Sesion } from "../../../nucleo";
import { VideoNoDisponible } from "../../../nucleo/video";
import type { EnlaceDeVideo, EstadoDeVideo, Videos } from "../../../nucleo/video-tipos";
import type {
  PuedeGrabar,
  RepositorioVideo,
  RepositorioVideosVencidos,
} from "../repositorios/video";

export type ResultadoSubida =
  | { tipo: "sube"; uid: string; url: string }
  | { tipo: Exclude<PuedeGrabar, "si"> };

type Dependencias = {
  sesion: Sesion;
  repo: RepositorioVideo;
  videos: Videos | null;
  limitar: (clave: string) => Promise<void>;
};

/** Video de la postulación (RF-35, RN-16): subirlo y verlo. */
export function crearServicioVideo({ sesion, repo, videos, limitar }: Dependencias) {
  const exigir = (): Videos => {
    if (!videos) throw new VideoNoDisponible();
    return videos;
  };
  return {
    /** A dónde manda el navegador el archivo. La dirección sirve una sola vez. */
    async pedirSubida(vacanteId: string): Promise<ResultadoSubida> {
      await limitar(sesion.usuarioId);
      const puede = await repo.puedeGrabar(vacanteId);
      if (puede !== "si") return { tipo: puede };
      const subida = await exigir().crearSubida(sesion.usuarioId);
      await repo.anotar(subida.uid, vacanteId);
      return { tipo: "sube", ...subida };
    },

    /** Le pregunta a Stream si llegó: lo que diga el navegador no basta. */
    async confirmar(uid: string): Promise<EstadoDeVideo> {
      const estado = await exigir().estado(uid);
      if (estado !== "listo") return estado;
      return (await repo.confirmar(uid)) ? "listo" : "falta";
    },

    /** Null si no hay video, ya se borró o esta persona no puede verlo: no se distingue. */
    async ver(postulacionId: string): Promise<EnlaceDeVideo | null> {
      const uid = await repo.dePostulacion(postulacionId);
      return uid ? exigir().enlace(uid) : null;
    },
  };
}

/** Tope por corrida; lo que falte se borra al día siguiente. */
const TANDAS = 10;
/** Cloudflare deja 6 peticiones a la vez por Worker. */
const A_LA_VEZ = 5;

/** Borra en Stream los que ya no se deben guardar y, solo los que sí se borraron, en la base. */
export async function borrarVideosVencidos(
  repo: RepositorioVideosVencidos,
  videos: Videos | null,
): Promise<{ videos: number; completa: boolean }> {
  let total = 0;
  for (let tanda = 0; tanda < TANDAS; tanda++) {
    const uids = await repo.porBorrar();
    if (uids.length === 0) return { videos: total, completa: true };
    if (!videos) break;
    const listos: string[] = [];
    for (let i = 0; i < uids.length; i += A_LA_VEZ) {
      const grupo = uids.slice(i, i + A_LA_VEZ);
      const resultados = await Promise.allSettled(grupo.map((uid) => videos.borrar(uid)));
      resultados.forEach((r, j) => {
        if (r.status === "fulfilled") listos.push(grupo[j] as string);
        else console.error("limpieza_videos", r.reason);
      });
    }
    if (listos.length > 0) total += await repo.borrados(listos);
    // Los que fallaron volverían a salir: mejor intentarlo mañana.
    if (listos.length < uids.length) break;
  }
  return { videos: total, completa: false };
}
