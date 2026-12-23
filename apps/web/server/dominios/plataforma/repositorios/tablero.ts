import type { DatosMetas, Sector } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type DiaDelTablero = {
  /** AAAA-MM-DD, del centro de México. */
  dia: string;
  candidatos: number;
  empresas: number;
  postulaciones: number;
};

export type Tablero = {
  empresasActivas: number;
  candidatos: number;
  metas: DatosMetas;
  postulaciones: number;
  vacantesPorSector: Record<Sector, number>;
  /** Los últimos 30, del más viejo a hoy. */
  dias: DiaDelTablero[];
};

/** Con el token del administrador: la base exige su segundo factor. No usa la llave de servicio. */
export function crearRepositorioTablero(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async ver(): Promise<Tablero> {
      const { data, error } = await cliente.rpc("tablero_admin");
      if (error) fallo("tablero_admin", error);
      return {
        empresasActivas: data.empresas_activas,
        candidatos: data.candidatos,
        metas: { empresas: data.meta_empresas, candidatos: data.meta_candidatos },
        postulaciones: data.postulaciones,
        vacantesPorSector: data.vacantes_por_sector,
        dias: data.dias,
      };
    },

    async ponerMetas(metas: DatosMetas): Promise<void> {
      const { error } = await cliente.rpc("poner_metas", {
        p_empresas: metas.empresas,
        p_candidatos: metas.candidatos,
      });
      if (error) fallo("poner_metas", error);
    },
  };
}
