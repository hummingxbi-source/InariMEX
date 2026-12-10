import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * RF-37 · Vacantes guardadas con el token del candidato. RLS solo deja ver, guardar y quitar las
 * suyas, y guardar solo vacantes que puede ver (D-030).
 */
export type RepositorioGuardadas = {
  ids(): Promise<string[]>;
  /** false si la vacante ya no se puede guardar (cerró o no existe). Guardar dos veces no falla. */
  guardar(vacanteId: string): Promise<boolean>;
  quitar(vacanteId: string): Promise<void>;
};

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_guardadas_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioGuardadas(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioGuardadas {
  return {
    async ids() {
      const { data, error } = await cliente
        .from("vacantes_guardadas")
        .select("vacante_id")
        .order("creado_en", { ascending: false });
      if (error) fallo("listar", error);
      return (data ?? []).map((f) => f.vacante_id as string);
    },

    async guardar(vacanteId) {
      const { error } = await cliente
        .from("vacantes_guardadas")
        .upsert(
          { candidato_id: sesion.usuarioId, vacante_id: vacanteId },
          { onConflict: "candidato_id,vacante_id", ignoreDuplicates: true },
        );
      if (!error) return true;
      // 42501: RLS (no la puede ver); 23503: no existe.
      if (error.code === "42501" || error.code === "23503") return false;
      fallo("guardar", error);
    },

    async quitar(vacanteId) {
      const { error } = await cliente
        .from("vacantes_guardadas")
        .delete()
        .eq("vacante_id", vacanteId);
      if (error) fallo("quitar", error);
    },
  };
}
