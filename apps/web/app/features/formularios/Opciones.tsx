import { IconoAlerta, IconoPalomita, type PropsIcono, unir } from "@inarimex/ui";
import { type ReactNode, useId } from "react";

export type Opcion = {
  valor: string;
  texto: string;
  /** Qué significa, en una frase. */
  detalle?: string;
  Icono?: (p: PropsIcono) => ReactNode;
};

/** Elegir una (`radio`) o varias (`checkbox`) viéndolas todas. Radios y casillas nativos. */
export function Opciones({
  leyenda,
  nombre,
  tipo = "radio",
  opciones,
  marcadas,
  error,
}: {
  leyenda: string;
  nombre: string;
  tipo?: "radio" | "checkbox";
  opciones: Opcion[];
  marcadas: string[];
  error?: string | undefined;
}) {
  const id = useId();
  const conDetalle = opciones.some((o) => o.detalle);
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined} className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-ink-soft">{leyenda}</legend>
      <div className={unir("grid gap-2", conDetalle ? "sm:grid-cols-2" : "grid-cols-2")}>
        {opciones.map(({ valor, texto, detalle, Icono }) => (
          <label
            key={valor}
            className={unir(
              "opcion flex min-h-13 cursor-pointer items-center gap-2 rounded-campo border bg-paper-2 px-2.5 py-2.5 text-navy",
              "hover:border-sky-300 has-checked:border-navy has-checked:bg-sky-100",
              "has-focus-visible:outline-3 has-focus-visible:outline-sky-500",
              error ? "border-orange-texto" : "border-mist",
            )}
          >
            <input
              type={tipo}
              name={nombre}
              value={valor}
              defaultChecked={marcadas.includes(valor)}
              className="peer sr-only"
            />
            {Icono ? (
              <Icono tamano={22} className="shrink-0 text-sky-600 peer-checked:text-orange-texto" />
            ) : (
              <span
                aria-hidden="true"
                className={unir(
                  "flex size-5 shrink-0 items-center justify-center border-[1.5px] border-sky-300 text-paper-2 peer-checked:border-navy peer-checked:bg-navy",
                  tipo === "radio" ? "rounded-full" : "rounded-[6px]",
                )}
              >
                <IconoPalomita tamano={14} className="opcion-marca" />
              </span>
            )}
            <span className="flex min-w-0 flex-col">
              <span className="text-sm leading-snug min-[400px]:text-base font-medium break-words">
                {texto}
              </span>
              {detalle && <span className="text-sm leading-snug text-ink-muted">{detalle}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          className="mensaje-campo mt-2 flex items-start gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </fieldset>
  );
}
