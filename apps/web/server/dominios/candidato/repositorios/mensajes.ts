import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { MensajeDelHilo } from "../tipos";

/**
 * Mensajes del candidato con la empresa (RF-115, D-183) con su token. RLS solo deja leer los de sus
 * postulaciones; escribir y marcar pasan por las funciones de la base.
 */
export type RechazoDeMensaje = "sin_permiso" | "hilo_cerrado";

/** Lo que la empresa escribió en cada postulación: el último y si queda alguno sin leer. */
export type ResumenDeHilo = { texto: string; fecha: string; sinLeer: boolean };

export type RepositorioMensajesDelCandidato = {
  hilo(postulacionId: string): Promise<MensajeDelHilo[]>;
  enviar(
    postulacionId: string,
    texto: string,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoDeMensaje }>;
  marcarLeidos(postulacionId: string): Promise<void>;
  /** Por id de postulación. Las que no tienen mensajes de la empresa no salen. */
  resumen(): Promise<Map<string, ResumenDeHilo>>;
  /** Cuántos mensajes de empresas no ha leído. */
  sinLeer(): Promise<number>;
};

/** Con más, se ven los más recientes. */
const MAXIMO_DEL_HILO = 200;
const MAXIMO_DEL_RESUMEN = 500;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_mensajes_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioMensajesDelCandidato(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioMensajesDelCandidato {
  return {
    async hilo(postulacionId) {
      // Sin autor_id: el candidato no necesita saber qué persona de la empresa escribió.
      const { data, error } = await cliente
        .from("mensajes")
        .select("id, autor_rol, texto, alerta_contacto, leido_candidato_en, creado_en")
        .eq("postulacion_id", postulacionId)
        .order("creado_en", { ascending: false })
        .limit(MAXIMO_DEL_HILO);
      if (error) fallo("leer_mensajes", error);
      return (data ?? [])
        .map((m) => ({
          id: m.id as string,
          mio: m.autor_rol === "candidato",
          texto: m.texto as string,
          alertaContacto: m.alerta_contacto as boolean,
          sinLeer: m.autor_rol === "empresa" && m.leido_candidato_en === null,
          fecha: m.creado_en as string,
        }))
        .reverse();
    },

    async enviar(postulacionId, texto) {
      const { error } = await cliente.rpc("enviar_mensaje", {
        p_postulacion_id: postulacionId,
        p_texto: texto,
      });
      if (!error) return { ok: true };
      if (error.hint === "sin_permiso" || error.hint === "hilo_cerrado") {
        return { ok: false, motivo: error.hint };
      }
      fallo("enviar_mensaje", error);
    },

    async marcarLeidos(postulacionId) {
      const { error } = await cliente.rpc("marcar_mensajes_leidos", {
        p_postulacion_id: postulacionId,
      });
      if (error) fallo("marcar_leidos", error);
    },

    async resumen() {
      const { data, error } = await cliente
        .from("mensajes")
        .select("postulacion_id, texto, leido_candidato_en, creado_en")
        .eq("autor_rol", "empresa")
        .order("creado_en", { ascending: false })
        .limit(MAXIMO_DEL_RESUMEN);
      if (error) fallo("resumen_de_mensajes", error);
      const hilos = new Map<string, ResumenDeHilo>();
      for (const m of data ?? []) {
        const id = m.postulacion_id as string;
        const sinLeer = m.leido_candidato_en === null;
        const hilo = hilos.get(id);
        // El primero que llega es el más reciente.
        if (!hilo)
          hilos.set(id, { texto: m.texto as string, fecha: m.creado_en as string, sinLeer });
        else if (sinLeer) hilo.sinLeer = true;
      }
      return hilos;
    },

    async sinLeer() {
      const { count, error } = await cliente
        .from("mensajes")
        .select("id", { count: "exact", head: true })
        .eq("autor_rol", "empresa")
        .is("leido_candidato_en", null);
      if (error) fallo("contar_sin_leer", error);
      return count ?? 0;
    },
  };
}
