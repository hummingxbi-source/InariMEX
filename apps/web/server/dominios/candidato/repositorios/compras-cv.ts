import type { DatosPlantilla } from "@inarimex/cv-plantillas";
import type { Diseno } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { CompraDeCv } from "../tipos";

/**
 * Compras del CV en PDF (RF-13, D-185) con el token del candidato. Aquí solo se compra y se lee: que
 * una compra esté pagada lo dice la pasarela, por una función que esta sesión no puede llamar.
 */
export type VersionDeCv = {
  huella: string;
  diseno: Diseno;
  contenido: Omit<DatosPlantilla, "fotoUrl">;
  foto: string | null;
};
export type RechazoDeCompra = "sin_permiso" | "precio_cambio" | "demasiadas";
export type ResultadoDePrueba = "pagada" | "rechazada";

export type RepositorioComprasCv = {
  precio(): Promise<{ centavos: number; dias: number } | null>;
  /** De la más nueva a la más vieja. */
  listar(): Promise<CompraDeCv[]>;
  /** Null si no existe o no es suya. */
  leer(compraId: string): Promise<CompraDeCv | null>;
  /** Lo que se compró, con su foto. Null si no existe o no es suya. */
  version(compraId: string): Promise<Omit<VersionDeCv, "huella"> | null>;
  comprar(
    version: VersionDeCv,
    centavos: number,
  ): Promise<{ ok: true; id: string } | { ok: false; motivo: RechazoDeCompra }>;
  /** Solo en local: la función vive en la semilla (supabase/seed/47_pagos_de_prueba.sql). */
  simularPago(compraId: string, resultado: ResultadoDePrueba): Promise<void>;
};

const MOTIVOS: readonly RechazoDeCompra[] = ["sin_permiso", "precio_cambio", "demasiadas"];
const LIMITE = 100;
const SELECCION =
  "id, estado, origen, monto_centavos, pagada_en, vigente_hasta, creado_en, cv_versiones!inner ( huella, diseno )";

type Fila = {
  id: string;
  estado: CompraDeCv["estado"];
  origen: CompraDeCv["origen"];
  monto_centavos: number;
  pagada_en: string | null;
  vigente_hasta: string | null;
  creado_en: string;
  cv_versiones: { huella: string; diseno: Diseno };
};

const aCompra = (f: Fila): CompraDeCv => ({
  id: f.id,
  estado: f.estado,
  origen: f.origen,
  montoCentavos: f.monto_centavos,
  pagadaEn: f.pagada_en,
  vigenteHasta: f.vigente_hasta,
  creadaEn: f.creado_en,
  huella: f.cv_versiones.huella,
  diseno: f.cv_versiones.diseno,
});

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_compra_cv_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioComprasCv(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioComprasCv {
  return {
    async precio() {
      const { data, error } = await cliente.rpc("precio_del_cv");
      if (error) fallo("precio_del_cv", error);
      const [fila] = (data ?? []) as { centavos: number; dias: number }[];
      return fila ?? null;
    },

    async listar() {
      const { data, error } = await cliente
        .from("cv_compras")
        .select(SELECCION)
        .order("creado_en", { ascending: false })
        .limit(LIMITE);
      if (error) fallo("listar_compras_cv", error);
      return ((data ?? []) as unknown as Fila[]).map(aCompra);
    },

    async leer(compraId) {
      const { data, error } = await cliente
        .from("cv_compras")
        .select(SELECCION)
        .eq("id", compraId)
        .maybeSingle();
      if (error) fallo("leer_compra_cv", error);
      return data ? aCompra(data as unknown as Fila) : null;
    },

    async version(compraId) {
      const { data, error } = await cliente
        .from("cv_compras")
        .select("cv_versiones!inner ( diseno, contenido, foto )")
        .eq("id", compraId)
        .maybeSingle();
      if (error) fallo("leer_version_cv", error);
      return data
        ? (data as unknown as { cv_versiones: Omit<VersionDeCv, "huella"> }).cv_versiones
        : null;
    },

    async comprar(version, centavos) {
      const { data, error } = await cliente.rpc("comprar_cv", {
        p_diseno: version.diseno,
        p_contenido: version.contenido,
        p_foto: version.foto,
        p_huella: version.huella,
        p_centavos: centavos,
      });
      if (!error) return { ok: true, id: data as string };
      const motivo = MOTIVOS.find((m) => m === error.hint);
      if (!motivo) fallo("comprar_cv", error);
      return { ok: false, motivo };
    },

    async simularPago(compraId, resultado) {
      const { error } = await cliente.rpc("simular_pago_cv", {
        p_compra_id: compraId,
        p_resultado: resultado,
      });
      if (error) fallo("simular_pago_cv", error);
    },
  };
}
