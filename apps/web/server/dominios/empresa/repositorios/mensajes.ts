import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { MensajeHilo } from "../tipos";

/**
 * Hilo de mensajes de una postulación (RF-115) con el token de la empresa. RLS deja ver el hilo si
 * se ve la postulación; escribir pasa siempre por `enviar_mensaje` (filtro de contacto y pausas en
 * la base). El contacto no se comparte aquí (RN-29).
 */
export type RechazoMensaje = "sin_permiso" | "hilo_cerrado" | "mensaje_largo" | "mensaje_vacio";

export type RepositorioMensajes = {
  deLaPostulacion(postulacionId: string, usuarioId: string): Promise<MensajeHilo[]>;
  enviar(
    postulacionId: string,
    texto: string,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoMensaje }>;
  marcarLeidos(postulacionId: string): Promise<void>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_mensajes_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioMensajes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioMensajes {
  return {
    async deLaPostulacion(postulacionId, usuarioId) {
      const { data, error } = await cliente
        .from("mensajes")
        .select("id, autor_id, autor_rol, texto, alerta_contacto, creado_en")
        .eq("postulacion_id", postulacionId)
        .order("creado_en", { ascending: true });
      if (error) fallo("listar_mensajes", error);
      return ((data ?? []) as Fila[]).map((m) => ({
        id: m.id as string,
        mio: m.autor_id === usuarioId,
        autorRol: m.autor_rol as MensajeHilo["autorRol"],
        texto: m.texto as string,
        alertaContacto: Boolean(m.alerta_contacto),
        creadoEn: m.creado_en as string,
      }));
    },

    async enviar(postulacionId, texto) {
      const { error } = await cliente.rpc("enviar_mensaje", {
        p_postulacion_id: postulacionId,
        p_texto: texto,
      });
      if (!error) return { ok: true };
      const pista = error.hint as RechazoMensaje | undefined;
      if (
        pista === "sin_permiso" ||
        pista === "hilo_cerrado" ||
        pista === "mensaje_largo" ||
        pista === "mensaje_vacio"
      ) {
        return { ok: false, motivo: pista };
      }
      fallo("enviar_mensaje", error);
    },

    async marcarLeidos(postulacionId) {
      const { error } = await cliente.rpc("marcar_mensajes_leidos", {
        p_postulacion_id: postulacionId,
      });
      if (error) fallo("marcar_leidos", error);
    },
  };
}
