import {
  diasRestantes,
  estadoVisible,
  semaforo,
  type Vacante,
} from "../../../server/dominios/empresa";
import type { ResumenVacante } from "../../features/vacantes/TarjetaVacante";

// Lo que comparten el Inicio y la lista de Vacantes (D-076): solo lo que la tarjeta necesita, el
// renglón completo no llega al navegador.

export function resumirVacantes(vacantes: Vacante[], ahora = new Date()) {
  const resumen: ResumenVacante[] = vacantes.map((v) => ({
    id: v.id,
    titulo: v.titulo,
    estado: estadoVisible(v, ahora),
    semaforo: semaforo(v, ahora),
    dias: diasRestantes(v, ahora),
    municipio: v.municipio,
    turno: v.turno,
    sueldoMin: v.sueldoMin,
    sueldoMax: v.sueldoMax,
  }));
  return {
    activas: resumen.filter((v) => ["publicada", "en_revision", "pausada"].includes(v.estado)),
    borradores: resumen.filter((v) => v.estado === "borrador"),
    cerradas: resumen.filter((v) => v.estado === "cerrada" || v.estado === "vencida"),
  };
}
