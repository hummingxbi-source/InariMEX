import type { PropsIcono } from "@inarimex/ui";
import { unir } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { IconoChevron } from "../vacantes/iconos";

/** Algo extra que se abre y se cierra. El borde punteado dice que no hace falta para seguir. */
export function Desplegable({
  Icono,
  titulo,
  texto,
  etiqueta,
  abierto: abiertoAlInicio = false,
  children,
}: {
  Icono?: (p: PropsIcono) => ReactNode;
  titulo: ReactNode;
  texto?: ReactNode;
  /** Por ejemplo, "Opcional". */
  etiqueta?: string;
  abierto?: boolean;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  return (
    <details
      open={abierto}
      onToggle={(e) => setAbierto(e.currentTarget.open)}
      className={unir(
        "desplegable rounded-tarjeta border",
        abierto ? "border-sky-300 bg-paper-2" : "border-dashed border-sky-300 bg-transparent",
      )}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-tarjeta px-4 py-3 hover:bg-sky-100">
        {Icono && <Icono tamano={22} className="shrink-0 text-sky-600" />}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium text-navy">{titulo}</span>
          {texto && <span className="text-sm text-ink-muted">{texto}</span>}
        </span>
        {etiqueta && <span className="shrink-0 text-sm text-ink-muted">{etiqueta}</span>}
        <IconoChevron tamano={20} className="desplegable-flecha shrink-0 text-sky-600" />
      </summary>
      <div className="flex flex-col gap-4 px-4 pt-2 pb-5">{children}</div>
    </details>
  );
}
