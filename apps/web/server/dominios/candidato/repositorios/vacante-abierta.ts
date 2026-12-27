import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/** Lo que pasa cuando el candidato abre una vacante, con su token (D-136). */
export type RepositorioVacanteAbierta = {
  /** Existe pero no se puede ver por ahora. Sin motivo: la base solo contesta sí o no. */
  enPausa(vacanteId: string): Promise<boolean>;
  /** Cuenta que esta persona la vio. Repetirlo no suma: la base guarda una por persona. */
  anotarVista(vacanteId: string): Promise<void>;
};

/** 23505: ya estaba contada. 42501: ya no la puede ver. 23503: ya no existe. */
const SIN_CONTAR = new Set(["23505", "42501", "23503"]);

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_vacante_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioVacanteAbierta(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioVacanteAbierta {
  return {
    async enPausa(vacanteId) {
      const { data, error } = await cliente.rpc("vacante_en_pausa", { p_vacante_id: vacanteId });
      if (error) fallo("en_pausa", error);
      return data === true;
    },

    async anotarVista(vacanteId) {
      // Sin `upsert`: el candidato puede insertar en `vacante_vistas`, pero no leerla.
      const { error } = await cliente
        .from("vacante_vistas")
        .insert({ vacante_id: vacanteId, candidato_id: sesion.usuarioId });
      if (error && !SIN_CONTAR.has(error.code)) fallo("anotar_vista", error);
    },
  };
}
