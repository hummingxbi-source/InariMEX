import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Constancia fiscal en el bucket privado `constancias-fiscales` (migración 20261219160000), con el
 * token del dueño: Storage solo le deja tocar `<organizacion_id>/<rfc_id>` y solo mientras nadie lo
 * está revisando. El navegador nunca la pide a Supabase; la sirve el Worker.
 */
export type TipoConstancia = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

export type RepositorioConstancias = {
  guardar(ruta: string, bytes: Uint8Array, tipo: TipoConstancia): Promise<void>;
  leer(ruta: string): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
};

const BUCKET = "constancias-fiscales";

export function crearRepositorioConstancias(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioConstancias {
  return {
    async guardar(ruta, bytes, tipo) {
      const { error } = await cliente.storage
        .from(BUCKET)
        .upload(ruta, bytes, { contentType: tipo, upsert: true, cacheControl: "0" });
      if (error) {
        console.error("empresa_constancia_fallo", { operacion: "subir_constancia" });
        throw new Error("Falló subir_constancia");
      }
    },

    async leer(ruta) {
      const { data, error } = await cliente.storage.from(BUCKET).download(ruta);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type };
    },
  };
}
