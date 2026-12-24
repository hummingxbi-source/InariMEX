import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { CvAbierto } from "../tipos";

/**
 * Registro de quién abrió qué CV (EMPRESA-CIERRE 4.4, regla 11) con el token de la empresa. La base
 * (`cv_abiertos`) solo deja verlo al dueño y no devuelve contacto. Lista paginada de 30 en 30.
 */
export type RepositorioCvAbiertos = {
  listar(pagina: number): Promise<CvAbierto[]>;
};

type Fila = Record<string, unknown>;

export function crearRepositorioCvAbiertos(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioCvAbiertos {
  return {
    async listar(pagina) {
      const { data, error } = await cliente.rpc("cv_abiertos", { p_pagina: pagina });
      if (error) {
        console.error("empresa_cv_abiertos_fallo", { codigo: error.code });
        throw new Error("Falló cv_abiertos");
      }
      return ((data ?? []) as Fila[]).map((v) => ({
        id: v.id as number,
        candidatoId: v.candidato_id as string,
        candidato: (v.candidato as string | null) ?? null,
        quien: (v.quien as string | null) ?? null,
        sucursal: (v.sucursal as string | null) ?? null,
        origen: (v.origen as CvAbierto["origen"]) ?? "postulacion",
        fecha: v.creado_en as string,
      }));
    },
  };
}
