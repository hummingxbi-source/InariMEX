import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Foto del candidato en el bucket privado `fotos-candidatos` (migración 20261209130000).
 * Con el token del candidato: las políticas de Storage solo le dejan tocar `<su id>/foto.*`.
 */
export type TipoFoto = "webp" | "jpg";

export type RepositorioFoto = {
  guardar(candidatoId: string, bytes: Uint8Array, tipo: TipoFoto): Promise<string>;
  leer(ruta: string): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
  quitar(candidatoId: string): Promise<void>;
};

const BUCKET = "fotos-candidatos";
const MIME: Record<TipoFoto, string> = { webp: "image/webp", jpg: "image/jpeg" };

export const rutaDeFoto = (candidatoId: string, tipo: TipoFoto) => `${candidatoId}/foto.${tipo}`;

function fallo(operacion: string, error: { message?: string; statusCode?: string }): never {
  console.error("candidato_foto_fallo", { operacion, estado: error.statusCode });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioFoto(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioFoto {
  const almacen = () => cliente.storage.from(BUCKET);

  return {
    async guardar(candidatoId, bytes, tipo) {
      const ruta = rutaDeFoto(candidatoId, tipo);
      const { error } = await almacen().upload(ruta, bytes, {
        contentType: MIME[tipo],
        upsert: true,
        cacheControl: "0",
      });
      if (error) fallo("subir_foto", error);

      // Si antes tenía la foto en el otro formato, se borra.
      const otra = rutaDeFoto(candidatoId, tipo === "webp" ? "jpg" : "webp");
      await almacen().remove([otra]);

      const { error: errorRuta } = await cliente
        .from("candidatos")
        .update({ foto_path: ruta })
        .eq("perfil_id", candidatoId);
      if (errorRuta) fallo("guardar_ruta_foto", errorRuta);
      return ruta;
    },

    async leer(ruta) {
      const { data, error } = await almacen().download(ruta);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type || "image/webp" };
    },

    async quitar(candidatoId) {
      const { error } = await cliente
        .from("candidatos")
        .update({ foto_path: null })
        .eq("perfil_id", candidatoId);
      if (error) fallo("quitar_ruta_foto", error);
      await almacen().remove([rutaDeFoto(candidatoId, "webp"), rutaDeFoto(candidatoId, "jpg")]);
    },
  };
}
