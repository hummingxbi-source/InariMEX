import type { PropsIcono } from "@inarimex/ui";
import { unir } from "@inarimex/ui";
import { type ReactNode, useId } from "react";

/**
 * Un tema del formulario: ícono, título, por qué se pide y sus campos. `suelta` quita la tarjeta
 * cuando lo de adentro ya son tarjetas.
 */
export function Seccion({
  Icono,
  titulo,
  texto,
  suelta = false,
  children,
}: {
  Icono: (p: PropsIcono) => ReactNode;
  titulo: string;
  texto?: ReactNode;
  suelta?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={unir(
        "flex flex-col gap-5",
        !suelta && "rounded-tarjeta border border-mist bg-paper-2 p-4 sm:p-6",
      )}
    >
      <div className={unir("flex gap-3", texto ? "items-start" : "items-center")}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy text-paper-2">
          <Icono tamano={20} />
        </span>
        <div className="flex flex-col">
          <h2 id={id} className="text-lg font-semibold text-navy">
            {titulo}
          </h2>
          {texto && <p className="text-sm text-ink-soft">{texto}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
