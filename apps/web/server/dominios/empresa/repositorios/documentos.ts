import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Documentos de verificación en buckets privados, con el token del dueño: Storage solo le deja tocar
 * los de su organización y solo mientras nadie los está revisando (migraciones 20261219160000 y
 * 20261219170000). El navegador nunca los pide a Supabase.
 *   constancias-fiscales  <organizacion_id>/<rfc_id>
 *   identificaciones      <organizacion_id>/frente y /reverso
 */
export type TipoDocumento = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
export type Bucket = "constancias-fiscales" | "identificaciones";

export type DocumentoGuardado = { nombre: string; bytes: number; tipo: string };

export type RepositorioDocumentos = {
  guardar(bucket: Bucket, ruta: string, bytes: Uint8Array, tipo: TipoDocumento): Promise<void>;
  leer(bucket: Bucket, ruta: string): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
  /** Los archivos que hay en la carpeta de la organización. */
  listar(bucket: Bucket, empresaId: string): Promise<DocumentoGuardado[]>;
  quitar(bucket: Bucket, rutas: string[]): Promise<void>;
};

function fallo(operacion: string): never {
  // Sin la ruta ni el nombre: son datos de la empresa (RNF-38).
  console.error("empresa_documentos_fallo", { operacion });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioDocumentos(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioDocumentos {
  return {
    async guardar(bucket, ruta, bytes, tipo) {
      const { error } = await cliente.storage
        .from(bucket)
        .upload(ruta, bytes, { contentType: tipo, upsert: true, cacheControl: "0" });
      if (error) fallo("subir_documento");
    },

    async leer(bucket, ruta) {
      const { data, error } = await cliente.storage.from(bucket).download(ruta);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type };
    },

    async listar(bucket, empresaId) {
      const { data, error } = await cliente.storage.from(bucket).list(empresaId, { limit: 10 });
      if (error) fallo("listar_documentos");
      return (data ?? []).map((o) => ({
        nombre: o.name,
        bytes: Number(o.metadata?.size ?? 0),
        tipo: String(o.metadata?.mimetype ?? ""),
      }));
    },

    async quitar(bucket, rutas) {
      const { error } = await cliente.storage.from(bucket).remove(rutas);
      if (error) fallo("quitar_documento");
    },
  };
}
