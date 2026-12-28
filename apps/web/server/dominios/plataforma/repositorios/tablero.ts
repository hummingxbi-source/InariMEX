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

/** Cuántos llegaron a cada paso, del primero al último. Los pasos están en el tablero. */
export type Embudos = { candidatos: number[]; empresas: number[] };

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

    /** De quienes se registraron en los últimos `dias`; sin `dias`, desde el inicio (D-152). */
    async embudos(dias: number | null): Promise<Embudos> {
      const { data, error } = await cliente.rpc("embudos_admin", { p_dias: dias });
      if (error) fallo("embudos_admin", error);
      return data as Embudos;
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
