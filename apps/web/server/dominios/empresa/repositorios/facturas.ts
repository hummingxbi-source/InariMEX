import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { DatosFactura, SolicitudFactura } from "../tipos";

/**
 * Facturas del lado de la empresa (EMPRESA-CIERRE 5.3) con el token del dueño. La solicitud la
 * inserta C al pagar y Luis sube el PDF y el XML; aquí solo se leen (RLS: "el dueño lee las suyas"),
 * se elige el uso de CFDI y se descargan los archivos del bucket privado `facturas`.
 */
export type RechazoUsoCfdi = "sin_permiso" | "uso_invalido" | "sin_rfc";

export type RepositorioFacturas = {
  listar(): Promise<SolicitudFactura[]>;
  datos(): Promise<DatosFactura | null>;
  fijarUso(
    rfcId: string,
    uso: string,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoUsoCfdi }>;
  /** Bytes del PDF o el XML de una factura lista, o null si no la puedes ver o no está. */
  archivo(
    id: string,
    tipo: "pdf" | "xml",
  ): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_facturas_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioFacturas(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioFacturas {
  return {
    async listar() {
      const { data, error } = await cliente
        .from("solicitudes_factura")
        .select(
          "id, estado, subtotal_centavos, iva_centavos, creado_en, lista_en, pdf_path, xml_path",
        )
        .order("creado_en", { ascending: false })
        .limit(100);
      if (error) fallo("listar_facturas", error);
      return ((data ?? []) as Fila[]).map((f) => ({
        id: f.id as string,
        estado: (f.estado as SolicitudFactura["estado"]) ?? "pendiente",
        subtotalCentavos: Number(f.subtotal_centavos ?? 0),
        ivaCentavos: Number(f.iva_centavos ?? 0),
        creadoEn: f.creado_en as string,
        listaEn: (f.lista_en as string | null) ?? null,
        tienePdf: Boolean(f.pdf_path),
        tieneXml: Boolean(f.xml_path),
      }));
    },

    async datos() {
      const { data, error } = await cliente.rpc("datos_de_factura").maybeSingle();
      if (error) fallo("datos_de_factura", error);
      if (!data) return null;
      const f = data as Fila;
      return {
        rfcId: f.rfc_id as string,
        rfc: f.rfc as string,
        razonSocial: f.razon_social as string,
        usoCfdi: (f.uso_cfdi as string | null) ?? null,
      };
    },

    async fijarUso(rfcId, uso) {
      const { error } = await cliente.rpc("fijar_uso_cfdi", { p_rfc_id: rfcId, p_uso: uso });
      if (!error) return { ok: true };
      const pista = error.hint as RechazoUsoCfdi | undefined;
      if (pista === "sin_permiso" || pista === "uso_invalido" || pista === "sin_rfc") {
        return { ok: false, motivo: pista };
      }
      fallo("fijar_uso_cfdi", error);
    },

    async archivo(id, tipo) {
      const columna = tipo === "pdf" ? "pdf_path" : "xml_path";
      const { data, error } = await cliente
        .from("solicitudes_factura")
        .select(columna)
        .eq("id", id)
        .maybeSingle();
      if (error) fallo("archivo_factura", error);
      const ruta = (data as Fila | null)?.[columna] as string | null | undefined;
      if (!ruta) return null;
      const descarga = await cliente.storage.from("facturas").download(ruta);
      if (descarga.error || !descarga.data) return null;
      return { bytes: await descarga.data.arrayBuffer(), tipoMime: descarga.data.type };
    },
  };
}
