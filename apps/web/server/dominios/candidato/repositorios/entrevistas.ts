import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { DatosDeLaEntrevista } from "../tipos";

/**
 * Entrevistas del candidato (RF-43, D-182) con su token. Las dos funciones de la base sacan a la
 * persona de la sesión: aquí nunca se manda quién es.
 */
export type RespuestaDeEntrevista = "confirmada" | "cambio_pedido" | "cancelada";
export type RechazoDeEntrevista = "sin_permiso" | "transicion_invalida" | "empresa_pausada";

export type RepositorioEntrevistasDelCandidato = {
  /** Vacío si la postulación no es suya. */
  deLaPostulacion(postulacionId: string): Promise<DatosDeLaEntrevista[]>;
  responder(
    entrevistaId: string,
    respuesta: RespuestaDeEntrevista,
    nota: string | null,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoDeEntrevista }>;
};

const MOTIVOS: readonly RechazoDeEntrevista[] = [
  "sin_permiso",
  "transicion_invalida",
  "empresa_pausada",
];

type Fila = {
  id: string;
  modalidad: DatosDeLaEntrevista["modalidad"];
  inicia_en: string;
  duracion_min: number;
  sucursal: string | null;
  domicilio: string | null;
  domicilio_verificado: boolean;
  enlace: string | null;
  quien_recibe: string | null;
  indicaciones: string | null;
  estado: DatosDeLaEntrevista["estado"];
  puede_pedir_cambio: boolean;
  en_pausa: boolean;
};

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_entrevista_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioEntrevistasDelCandidato(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEntrevistasDelCandidato {
  return {
    async deLaPostulacion(postulacionId) {
      const { data, error } = await cliente.rpc("mis_entrevistas", {
        p_postulacion_id: postulacionId,
      });
      if (error) fallo("listar_entrevistas", error);
      return ((data ?? []) as Fila[]).map((f) => ({
        id: f.id,
        modalidad: f.modalidad,
        iniciaEn: f.inicia_en,
        duracionMin: f.duracion_min,
        sucursal: f.sucursal,
        domicilio: f.domicilio,
        domicilioVerificado: f.domicilio_verificado,
        enlace: f.enlace,
        quienRecibe: f.quien_recibe,
        indicaciones: f.indicaciones,
        estado: f.estado,
        puedePedirCambio: f.puede_pedir_cambio,
        enPausa: f.en_pausa,
      }));
    },

    async responder(entrevistaId, respuesta, nota) {
      const { error } = await cliente.rpc("responder_entrevista", {
        p_id: entrevistaId,
        p_respuesta: respuesta,
        p_nota: nota,
      });
      if (!error) return { ok: true };
      const motivo = MOTIVOS.find((m) => m === error.hint);
      if (motivo) return { ok: false, motivo };
      fallo("responder_entrevista", error);
    },
  };
}
