import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Logo de la empresa en el bucket privado `logos-empresas` (migración 20261211160000):
 * `<organizacion_id>/logo.webp`. Lo lee cualquier persona con sesión (es información pública de la
 * empresa); el navegador nunca lo pide a Supabase, lo sirve el Worker.
 */
export type RepositorioLogos = {
  /** El logo de la empresa que publicó esa vacante (RLS: solo si el candidato puede verla). */
  deVacante(vacanteId: string): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
};

export function crearRepositorioLogos(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioLogos {
  return {
    async deVacante(vacanteId) {
      const { data: fila, error: errorFila } = await cliente
        .from("vacantes")
        .select("organizaciones ( logo_path )")
        .eq("id", vacanteId)
        .maybeSingle();
      const ruta = (fila as { organizaciones?: { logo_path?: string | null } | null } | null)
        ?.organizaciones?.logo_path;
      if (errorFila || !ruta) return null;
      const { data, error } = await cliente.storage.from("logos-empresas").download(ruta);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type || "image/webp" };
    },
  };
}
