import type { RepositorioEstadisticas } from "../repositorios/estadisticas";
import type { ComparativoSucursal, EstadisticasVacante, TasaDeRespuesta } from "../tipos";

/**
 * Estadísticas por vacante (EMPRESA-CIERRE 4.5). El permiso lo cuida la base; aquí se traduce el
 * tiempo de respuesta a una frase, como en el resto de la app no mostramos números crudos a secas.
 */
export type DependenciasEstadisticas = { repo: RepositorioEstadisticas };

/**
 * El tiempo promedio a la primera respuesta, como lo lee una persona. Null = todavía sin responder.
 * Se redondea hacia arriba: "menos de 1 hora", "3 horas", "2 días".
 */
export function describirTiempoRespuesta(minutos: number | null): string {
  if (minutos === null) return "Aún no respondes ninguna";
  if (minutos < 60) return "En promedio, menos de 1 hora";
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `En promedio, ${horas} ${horas === 1 ? "hora" : "horas"}`;
  const dias = Math.round(horas / 24);
  return `En promedio, ${dias} ${dias === 1 ? "día" : "días"}`;
}

/**
 * Mínimo de postulaciones para mostrar la tasa: con muy pocas, un porcentaje engaña. Y el umbral de
 * la insignia "responde a la mayoría", como el de Indeed (más del 51% en 30 días). Si Luis pide otro
 * número, se mueve aquí (no hay catálogo para esto todavía).
 */
export const MINIMO_PARA_MEDIR = 5;
export const UMBRAL_RESPONDE = 51;

/** La tasa de respuesta como la lee la empresa en su panel (EMPRESA-CIERRE 4.5). */
export function describirTasaDeRespuesta(tasa: TasaDeRespuesta): {
  respondeMayoria: boolean;
  suficiente: boolean;
  frase: string;
} {
  if (tasa.total < MINIMO_PARA_MEDIR) {
    return {
      respondeMayoria: false,
      suficiente: false,
      frase: "Aún no hay suficientes postulaciones para medir qué tan rápido respondes.",
    };
  }
  const respondeMayoria = tasa.porcentaje >= UMBRAL_RESPONDE;
  return {
    respondeMayoria,
    suficiente: true,
    frase: respondeMayoria
      ? "Respondes a la mayoría de tus postulantes. Los candidatos lo ven y se animan a postularse."
      : `Respondes a ${tasa.porcentaje}% de tus postulantes en 30 días. Contesta a más para que los candidatos lo noten.`,
  };
}

export function crearServicioEstadisticas({ repo }: DependenciasEstadisticas) {
  return {
    /** Métricas de una vacante, o null si no la puedes ver (no se revela el motivo). */
    deVacante(vacanteId: string): Promise<EstadisticasVacante | null> {
      return repo.deVacante(vacanteId);
    },

    /** Comparativo entre sucursales; vacío si no eres dueño. */
    comparativoSucursales(): Promise<ComparativoSucursal[]> {
      return repo.comparativoSucursales();
    },

    /** La tasa de respuesta de la organización, o null si no eres miembro de una empresa. */
    tasaDeRespuesta(): Promise<TasaDeRespuesta | null> {
      return repo.tasaDeRespuesta();
    },
  };
}

export type ServicioEstadisticas = ReturnType<typeof crearServicioEstadisticas>;
