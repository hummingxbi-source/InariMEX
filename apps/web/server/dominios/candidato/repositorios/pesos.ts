import type { PesosCoincidencia } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Los pesos de la coincidencia que valen hoy (RF-34, D-108), con el token del candidato. Son los
 * mismos con los que la base calcula el porcentaje que ve la empresa; siempre suman 100.
 */
export function crearRepositorioPesos(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async leer(): Promise<PesosCoincidencia> {
      const { data, error } = await cliente.rpc("pesos_coincidencia");
      if (error) {
        console.error("candidato_pesos_fallo", { codigo: error.code });
        throw new Error("Falló leer los pesos de la coincidencia");
      }
      return data as PesosCoincidencia;
    },
  };
}
