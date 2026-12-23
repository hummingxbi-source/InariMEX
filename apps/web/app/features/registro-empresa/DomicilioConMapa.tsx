import type { ReactNode } from "react";

/**
 * Domicilio y mapa (D-074). En celular y laptop chica, uno debajo del otro. En pantalla grande,
 * lado a lado: los campos (y el botón) a la izquierda y el mapa a la derecha, para no hacer una
 * columna larga con mucho espacio vacío a los lados.
 */
export function DomicilioConMapa({ campos, mapa }: { campos: ReactNode; mapa: ReactNode }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:items-start xl:gap-10">
      <div className="flex min-w-0 flex-col gap-6">{campos}</div>
      <div className="min-w-0 xl:sticky xl:top-8">{mapa}</div>
    </div>
  );
}
