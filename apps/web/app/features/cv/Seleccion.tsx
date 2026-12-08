import { IconoAlerta, unir } from "@inarimex/ui";
import { type SelectHTMLAttributes, useId } from "react";

/** Lista desplegable con la misma forma que `Campo`. Candidata a pasar a packages/ui (C). */
export function Seleccion({
  etiqueta,
  error,
  opciones,
  vacio = "Elige una opción",
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  etiqueta: string;
  error?: string | undefined;
  opciones: { valor: string; texto: string }[];
  vacio?: string;
}) {
  const id = useId();
  return (
    <div className={unir("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {etiqueta}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={unir(
          "min-h-12 w-full rounded-campo border bg-paper-2 px-4 text-base text-navy",
          "focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200",
          error ? "border-orange-texto" : "border-mist hover:border-sky-300",
        )}
        {...props}
      >
        <option value="">{vacio}</option>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      {error && (
        <p
          id={`${id}-error`}
          className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} />
          {error}
        </p>
      )}
    </div>
  );
}

/** Grupo de opciones tipo chip (radio o casilla) para 360 px. */
export function Chips({
  leyenda,
  nombre,
  tipo,
  opciones,
  marcadas,
  error,
}: {
  leyenda: string;
  nombre: string;
  tipo: "radio" | "checkbox";
  opciones: { valor: string; texto: string }[];
  marcadas: string[];
  error?: string | undefined;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1 text-sm font-medium text-ink-soft">{leyenda}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <label
            key={o.valor}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-mist bg-paper-2 px-4 text-navy has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
          >
            <input
              type={tipo}
              name={nombre}
              value={o.valor}
              defaultChecked={marcadas.includes(o.valor)}
              className="sr-only"
            />
            {o.texto}
          </label>
        ))}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} />
          {error}
        </p>
      )}
    </fieldset>
  );
}
