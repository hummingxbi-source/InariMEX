import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { ReportePausa } from "../tipos";

/**
 * Reportes que pausaron a la empresa, del lado de ella (EMPRESA-CIERRE 3.3), con su token. La base
 * (`reportes_de_mi_empresa`) nunca devuelve quién reportó ni el relato; solo el motivo, el nivel y
 * qué se pausó, y únicamente de reportes ya revisados que procedieron. La respuesta pasa por
 * `responder_reporte`, que valida el permiso fino. La tabla `reportes` es de C (D-096).
 */
export type RechazoResponder = "sin_permiso" | "sin_reporte" | "texto_invalido";

export type RepositorioReportes = {
  listar(): Promise<ReportePausa[]>;
  responder(
    reporteId: string,
    texto: string,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoResponder }>;
};

type Fila = Record<string, unknown>;

export function crearRepositorioReportes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioReportes {
  return {
    async listar() {
      const { data, error } = await cliente.rpc("reportes_de_mi_empresa");
      if (error) {
        console.error("empresa_reportes_fallo", { codigo: error.code });
        throw new Error("Falló reportes_de_mi_empresa");
      }
      return ((data ?? []) as Fila[]).map((r) => ({
        id: r.id as string,
        nivel: (r.nivel as ReportePausa["nivel"]) ?? "otro",
        motivo: r.motivo as string,
        afecta: (r.afecta as ReportePausa["afecta"]) ?? "sucursal",
        afectado: (r.afectado as string | null) ?? "tu empresa",
        estadoSeguridad: (r.estado_seguridad as string | null) ?? "normal",
        ocurrioEn: (r.ocurrio_en as string | null) ?? null,
        creadoEn: r.creado_en as string,
        respondido: Boolean(r.respondido),
      }));
    },

    async responder(reporteId, texto) {
      const { error } = await cliente.rpc("responder_reporte", {
        p_reporte_id: reporteId,
        p_texto: texto,
      });
      if (!error) return { ok: true };
      const pista = error.hint as RechazoResponder | undefined;
      if (pista === "sin_permiso" || pista === "sin_reporte" || pista === "texto_invalido") {
        return { ok: false, motivo: pista };
      }
      console.error("empresa_responder_reporte_fallo", { codigo: error.code });
      throw new Error("Falló responder_reporte");
    },
  };
}
