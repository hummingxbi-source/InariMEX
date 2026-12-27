import type { Sesion } from "../../../nucleo";
import { clienteDeServicio } from "../../../nucleo/supabase/servicio";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

export type PuedeGrabar =
  | "si"
  | "sin_permiso"
  | "no_disponible"
  | "no_pide_video"
  | "ya_postulado"
  | "demasiados";

export type RepositorioVideo = {
  puedeGrabar(vacanteId: string): Promise<PuedeGrabar>;
  /** El video de una postulación, si quien tiene la sesión puede verlo. Lo decide la base. */
  dePostulacion(postulacionId: string): Promise<string | null>;
  /** Anota de quién es, después de pedírselo a Stream. */
  anotar(uid: string, vacanteId: string): Promise<void>;
  /** Falso si no es de quien tiene la sesión. */
  confirmar(uid: string): Promise<boolean>;
};

/**
 * Leer va con el token de la persona. Anotar y confirmar usan la llave de servicio: si la persona
 * pudiera hacerlo, pondría el identificador del video de alguien más. El dueño siempre sale de la
 * sesión. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export function crearRepositorioVideo(sesion: Sesion, env: object): RepositorioVideo {
  const suyo = clienteDeUsuario(sesion, env);
  const servicio = clienteDeServicio(env);
  const llamar = async (cliente: typeof suyo, rpc: string, args: object) => {
    const { data, error } = await cliente.rpc(rpc, args);
    if (error) throw new Error(`Falló ${rpc} (${error.code})`);
    return data as unknown;
  };
  return {
    puedeGrabar: async (vacanteId) =>
      (await llamar(suyo, "puedo_grabar_video", { p_vacante_id: vacanteId })) as PuedeGrabar,
    dePostulacion: async (postulacionId) =>
      (await llamar(suyo, "video_de_postulacion", { p_postulacion_id: postulacionId })) as
        | string
        | null,
    async anotar(uid, vacanteId) {
      await llamar(servicio, "anotar_video", {
        p_uid: uid,
        p_candidato_id: sesion.usuarioId,
        p_vacante_id: vacanteId,
      });
    },
    confirmar: async (uid) =>
      (await llamar(servicio, "confirmar_video", {
        p_uid: uid,
        p_candidato_id: sesion.usuarioId,
      })) as boolean,
  };
}

export type RepositorioVideosVencidos = {
  porBorrar(): Promise<string[]>;
  borrados(uids: string[]): Promise<number>;
};

/** Para la limpieza diaria, que corre sin sesión. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4). */
export function crearRepositorioVideosVencidos(env: object): RepositorioVideosVencidos {
  const cliente = clienteDeServicio(env);
  return {
    async porBorrar() {
      const { data, error } = await cliente.rpc("videos_por_borrar");
      if (error) throw new Error(`Falló videos_por_borrar: ${error.code}`);
      return (data ?? []) as string[];
    },
    async borrados(uids) {
      const { data, error } = await cliente.rpc("videos_borrados", { p_uids: uids });
      if (error) throw new Error(`Falló videos_borrados: ${error.code}`);
      return data as number;
    },
  };
}
