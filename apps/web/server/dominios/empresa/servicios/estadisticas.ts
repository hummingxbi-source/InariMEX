import type { RepositorioEstadisticas } from "../repositorios/estadisticas";
import type { ComparativoSucursal, EstadisticasVacante } from "../tipos";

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
  };
}

export type ServicioEstadisticas = ReturnType<typeof crearServicioEstadisticas>;
