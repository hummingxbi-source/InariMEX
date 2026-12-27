import { EntradaInvalida } from "../../../nucleo";
import type { RechazoResponder, RepositorioReportes } from "../repositorios/reportes";
import type { ReportePausa } from "../tipos";

/**
 * Reportes que pausaron a la empresa (EMPRESA-CIERRE 3.3). El permiso y el motivo visible los cuida
 * la base; aquí se traduce el rechazo a un mensaje claro. La empresa nunca ve quién reportó.
 */
export type DependenciasReportes = { repo: RepositorioReportes };

const RESPONDER: Record<RechazoResponder, string> = {
  sin_permiso: "Pide al dueño o al encargado de esta sucursal que responda este reporte.",
  sin_reporte: "Este reporte ya no está activo.",
  texto_invalido: "Escribe tu respuesta.",
};

/** El nivel del reporte, como lo lee una persona. */
export const NIVEL_REPORTE: Record<ReportePausa["nivel"], string> = {
  peligro: "Peligro",
  engano: "Engaño",
  otro: "Otro",
};

export function crearServicioReportes({ repo }: DependenciasReportes) {
  return {
    listar(): Promise<ReportePausa[]> {
      return repo.listar();
    },

    async responder(reporteId: string, texto: string): Promise<void> {
      const r = await repo.responder(reporteId, texto);
      if (!r.ok) throw new EntradaInvalida({ formulario: RESPONDER[r.motivo] });
    },
  };
}

export type ServicioReportes = ReturnType<typeof crearServicioReportes>;
