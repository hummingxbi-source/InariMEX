import type { Lista } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type RenglonExportado = Record<string, string | number | boolean | null>;

/** Con el token del administrador: la base exige su segundo factor y anota la exportación. */
export function crearRepositorioExportar(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async lista(lista: Lista): Promise<RenglonExportado[]> {
      const { data, error } = await cliente.rpc("exportar_lista", { p_lista: lista });
      if (error) fallo("exportar_lista", error);
      return data;
    },
  };
}
