import type { PesosCoincidencia } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

/** Con el token del administrador: la base exige su segundo factor para cambiarlos. */
export function crearRepositorioCoincidencia(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async ver(): Promise<PesosCoincidencia> {
      const { data, error } = await cliente.rpc("pesos_coincidencia");
      if (error) fallo("pesos_coincidencia", error);
      return data;
    },

    async poner(pesos: PesosCoincidencia): Promise<void> {
      const { error } = await cliente.rpc("poner_pesos_coincidencia", {
        p_zona: pesos.zona,
        p_turno: pesos.turno,
        p_sueldo: pesos.sueldo,
        p_habilidades: pesos.habilidades,
        p_experiencia: pesos.experiencia,
        p_escolaridad: pesos.escolaridad,
      });
      if (error) fallo("poner_pesos_coincidencia", error);
    },
  };
}
