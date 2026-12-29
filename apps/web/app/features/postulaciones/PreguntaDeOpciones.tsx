import { IconoAlerta, unir } from "@inarimex/ui";
import { useId } from "react";

export type Opcion<V extends string = string> = { valor: V; texto: string };

export const SI_O_NO: Opcion<"si" | "no">[] = [
  { valor: "si", texto: "Sí" },
  { valor: "no", texto: "No" },
];

/** Una pregunta que se contesta con un toque. Con `apiladas`, cada respuesta va en su renglón. */
export function PreguntaDeOpciones<V extends string>({
  nombre,
  texto,
  opciones,
  error,
  apiladas = false,
  alElegir,
}: {
  nombre: string;
  texto: string;
  opciones: readonly Opcion<V>[];
  error?: string | undefined;
  apiladas?: boolean;
  alElegir?: (valor: V) => void;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? id : undefined}>
      <legend className="mb-2 text-navy">{texto}</legend>
      <div
        className={unir(
          "grid gap-2",
          apiladas ? "grid-cols-1" : opciones.length === 3 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
        {opciones.map((o) => (
          <label
            key={o.valor}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-campo border border-mist bg-paper-2 px-2 text-center leading-tight font-semibold text-navy has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
          >
            <input
              type="radio"
              name={nombre}
              value={o.valor}
              required
              className="sr-only"
              onChange={alElegir && (() => alElegir(o.valor))}
            />
            {o.texto}
          </label>
        ))}
      </div>
      {error && (
        <p id={id} className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto">
          <IconoAlerta tamano={16} />
          {error}
        </p>
      )}
    </fieldset>
  );
}
