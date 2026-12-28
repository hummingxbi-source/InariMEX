import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type Ajuste = {
  clave: string;
  valor: number;
  minimo: number;
  maximo: number;
  decimales: number;
};

/** Con el token del administrador: la base exige su segundo factor y revisa cada rango. */
export function crearRepositorioAjustes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async ver(): Promise<Ajuste[]> {
      const { data, error } = await cliente.rpc("ajustes_del_panel");
      if (error) fallo("ajustes_del_panel", error);
      return data;
    },

    async poner(cambios: Record<string, number>): Promise<void> {
      const { error } = await cliente.rpc("poner_ajustes", { p_ajustes: cambios });
      if (error) fallo("poner_ajustes", error);
    },
  };
}

export type RepositorioAjustes = ReturnType<typeof crearRepositorioAjustes>;
