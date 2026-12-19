import type { Sector } from "@inarimex/esquemas";
import { unir } from "@inarimex/ui";
import { PUESTOS_SUGERIDOS } from "./puestos";

/** Puestos para tocar en vez de escribir. Marca el que coincide con lo escrito. */
export function ChipsPuesto({
  sector,
  valor,
  alElegir,
  oscuro = false,
}: {
  sector: Sector | null;
  valor: string;
  alElegir: (puesto: string) => void;
  oscuro?: boolean;
}) {
  if (!sector) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Puestos comunes">
      {PUESTOS_SUGERIDOS[sector].map((puesto) => {
        const elegido = valor.trim().toLowerCase() === puesto.toLowerCase();
        return (
          <li key={puesto}>
            <button
              type="button"
              aria-pressed={elegido}
              onClick={() => alElegir(puesto)}
              className={unir(
                "boton-toque min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
                oscuro
                  ? elegido
                    ? "border-orange bg-orange text-navy-900"
                    : "border-navy-700 bg-navy-deep text-paper hover:border-sky-300"
                  : elegido
                    ? "border-navy bg-navy text-paper-2"
                    : "border-mist bg-paper-2 text-navy hover:border-sky-300",
              )}
            >
              {puesto}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
