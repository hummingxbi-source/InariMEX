import { SECTORES, type Sector } from "@inarimex/esquemas";
import { unir } from "@inarimex/ui";
import { ICONO_SECTOR } from "./IconosSector";
import { TEXTO_SECTOR } from "./puestos";

/**
 * Elegir sector con tarjetas grandes en vez de una lista desplegable: se ve todo de un vistazo
 * y se elige con un toque (radio nativo, funciona con teclado y lector de pantalla).
 */
export function TarjetasSector({
  name = "sector",
  valor,
  alCambiar,
  error,
  oscuro = false,
  conteos,
}: {
  name?: string;
  valor: string;
  alCambiar: (sector: Sector) => void;
  error?: string | undefined;
  oscuro?: boolean;
  /** Vacantes publicadas por sector (reales). Si no se pasan, no se enseña nada. */
  conteos?: Partial<Record<Sector, number>> | undefined;
}) {
  return (
    <fieldset
      className="flex flex-col gap-3"
      aria-describedby={error ? `${name}-error` : undefined}
    >
      <legend className="sr-only">Sector</legend>
      {SECTORES.map((sector) => {
        const Icono = ICONO_SECTOR[sector];
        return (
          <label
            key={sector}
            className={unir(
              "tarjeta-eleccion flex min-h-18 cursor-pointer items-center gap-4 rounded-tarjeta border-2 px-4 py-3",
              "has-focus-visible:outline-3 has-focus-visible:outline-sky-500",
              oscuro
                ? "border-navy-700 bg-navy-deep text-paper has-checked:border-orange has-checked:bg-navy-700"
                : "border-mist bg-paper-2 text-navy has-checked:border-navy has-checked:bg-sky-100",
            )}
          >
            <input
              type="radio"
              name={name}
              value={sector}
              checked={valor === sector}
              onChange={() => alCambiar(sector)}
              className="sr-only"
            />
            <span
              className={unir(
                "flex size-12 shrink-0 items-center justify-center rounded-full",
                oscuro ? "bg-navy-900 text-orange" : "bg-orange-100 text-orange-texto",
              )}
            >
              <Icono />
            </span>
            <span className="flex flex-col">
              <span className="text-lg font-semibold">{TEXTO_SECTOR[sector].titulo}</span>
              <span className={unir("text-sm", oscuro ? "text-sky-200" : "text-ink-soft")}>
                {TEXTO_SECTOR[sector].texto}
              </span>
              {conteos && (
                <span
                  className={unir(
                    "mt-1 text-sm font-semibold tabular-nums",
                    oscuro ? "text-orange-300" : "text-orange-texto",
                  )}
                >
                  {(conteos[sector] ?? 0) > 0
                    ? `${conteos[sector]} ${conteos[sector] === 1 ? "vacante" : "vacantes"} hoy`
                    : "Llegando pronto"}
                </span>
              )}
            </span>
            <span
              aria-hidden="true"
              className={unir(
                "marca-eleccion ml-auto size-6 shrink-0 rounded-full border-2",
                oscuro ? "border-sky-300" : "border-mist",
              )}
            />
          </label>
        );
      })}
      {error && (
        <p
          id={`${name}-error`}
          className={unir("text-sm", oscuro ? "text-orange-300" : "text-orange-texto")}
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
