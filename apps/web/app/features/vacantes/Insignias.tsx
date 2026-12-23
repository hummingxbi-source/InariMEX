import type { EstadoVacante } from "@inarimex/esquemas";
import { unir } from "@inarimex/ui";
import { NOMBRE_ESTADO } from "./textos";

export type Semaforo = "vigente" | "por_vencer" | "vencida";

// Insignias de la vacante. Solo colores de la paleta (D-013, D-023): el texto siempre dice lo
// mismo que el color, para no depender solo de él (RNF-06).

const CLASES_ESTADO: Record<EstadoVacante, string> = {
  borrador: "border border-mist bg-paper-2 text-ink-soft",
  en_revision: "bg-sky-100 text-navy",
  publicada: "bg-navy text-paper-2",
  pausada: "border border-sky-300 bg-paper-2 text-navy",
  cerrada: "border border-mist text-ink-muted",
  vencida: "border border-orange-texto text-orange-texto",
};

/** Sobre la cabecera azul marino de una tarjeta activa, los colores claros se invierten. */
const SOBRE_OSCURO: Partial<Record<EstadoVacante, string>> = {
  publicada: "bg-paper-2 text-navy",
  pausada: "border border-sky-300 text-sky-200",
  en_revision: "bg-sky-200 text-navy",
};

export function InsigniaEstado({
  estado,
  enFondoOscuro = false,
}: {
  estado: EstadoVacante;
  enFondoOscuro?: boolean;
}) {
  return (
    <span
      className={unir(
        "inline-flex shrink-0 items-center rounded-full px-3 py-1 text-sm font-medium",
        (enFondoOscuro && SOBRE_OSCURO[estado]) || CLASES_ESTADO[estado],
      )}
    >
      {NOMBRE_ESTADO[estado]}
    </span>
  );
}

/** Semáforo de vigencia (RF-21) con la paleta: azul cielo, naranja y contorno naranja. */
export function InsigniaVigencia({ semaforo, dias }: { semaforo: Semaforo; dias: number | null }) {
  if (semaforo === "vencida") return null; // ya lo dice la insignia de estado
  const porVencer = semaforo === "por_vencer";
  return (
    <span
      className={unir(
        "inline-flex shrink-0 items-center rounded-full px-3 py-1 text-sm font-medium tabular-nums",
        porVencer ? "bg-orange text-navy" : "bg-sky-100 text-navy",
      )}
    >
      {porVencer ? (dias === 1 ? "Vence mañana" : `Vence en ${dias} días`) : `Quedan ${dias} días`}
    </span>
  );
}
