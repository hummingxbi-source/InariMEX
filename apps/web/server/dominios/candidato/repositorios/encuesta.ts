import type { Encuesta } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * La encuesta después de la entrevista (RF-101, D-193) con el token del candidato. La tabla no se lee
 * directo: cada función de la base saca a la persona de la sesión.
 */
const esquemaPendiente = z
  .object({
    postulacion_id: z.string(),
    vacante_id: z.string(),
    titulo: z.string(),
    empresa: z.string(),
    inicia_en: z.string(),
    cual: z.enum(["entrevista", "respuesta"]),
  })
  .transform((f) => ({
    postulacionId: f.postulacion_id,
    vacanteId: f.vacante_id,
    titulo: f.titulo,
    empresaNombre: f.empresa,
    iniciaEn: f.inicia_en,
    /** "entrevista": las seis preguntas. "respuesta": la de los 15 días. */
    cual: f.cual,
  }));
export type EncuestaPendiente = z.output<typeof esquemaPendiente>;

/** "avisado": algo de lo que contestó le llegó al administrador. */
export type ResultadoDeEncuesta = "guardado" | "avisado" | "no_disponible";

export type RepositorioEncuesta = {
  /** Lo que falta contestar: todo, o lo de una postulación. */
  pendientes(postulacionId?: string): Promise<EncuestaPendiente[]>;
  contestar(postulacionId: string, encuesta: Encuesta): Promise<ResultadoDeEncuesta>;
  contestarSiRespondieron(
    postulacionId: string,
    respondieron: boolean,
  ): Promise<Exclude<ResultadoDeEncuesta, "avisado">>;
};

export function crearRepositorioEncuesta(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEncuesta {
  function fallo(operacion: string, error: { code?: string }): never {
    console.error("candidato_encuesta_fallo", { operacion, codigo: error.code });
    throw new Error(`Falló ${operacion}`);
  }
  return {
    async pendientes(postulacionId) {
      const { data, error } = await cliente.rpc("mis_encuestas", {
        p_postulacion_id: postulacionId ?? null,
      });
      if (error) fallo("mis_encuestas", error);
      return esquemaPendiente.array().parse(data ?? []);
    },

    async contestar(postulacionId, e) {
      const { data, error } = await cliente.rpc("contestar_encuesta", {
        p_postulacion_id: postulacionId,
        p_se_hizo: e.seHizo,
        ...(e.seHizo === "si"
          ? {
              p_como_se_acordo: e.comoSeAcordo,
              p_como_se_anuncio: e.comoSeAnuncio,
              p_con_respeto: e.conRespeto,
              p_pidieron_dinero: e.pidieronDinero,
              p_se_sintio_seguro: e.seSintioSeguro,
            }
          : {}),
      });
      if (error?.hint === "no_disponible") return "no_disponible";
      if (error) fallo("contestar_encuesta", error);
      return data === true ? "avisado" : "guardado";
    },

    async contestarSiRespondieron(postulacionId, respondieron) {
      const { error } = await cliente.rpc("contestar_si_respondieron", {
        p_postulacion_id: postulacionId,
        p_respondieron: respondieron,
      });
      if (error?.hint === "no_disponible") return "no_disponible";
      if (error) fallo("contestar_si_respondieron", error);
      return "guardado";
    },
  };
}
