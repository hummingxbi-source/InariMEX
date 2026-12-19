import { unir } from "@inarimex/ui";

/** Avance dentro de un paso: "1 de 3" con puntitos que se alargan en el actual. */
export function PuntosMiniPaso({
  actual,
  total,
  oscuro = false,
}: {
  actual: number;
  total: number;
  oscuro?: boolean;
}) {
  return (
    <p className="flex items-center gap-2">
      <span className="sr-only">{`Pregunta ${actual + 1} de ${total}`}</span>
      {Array.from({ length: total }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: posiciones fijas
          key={i}
          aria-hidden="true"
          className={unir(
            "h-1.5 rounded-full transition-all duration-300",
            i === actual ? "w-6 bg-orange" : "w-1.5",
            i < actual && "bg-orange",
            i > actual && (oscuro ? "bg-navy-700" : "bg-mist"),
          )}
        />
      ))}
    </p>
  );
}
