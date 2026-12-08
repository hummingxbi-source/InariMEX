import { useEffect, useRef } from "react";
import { PuntaColita } from "../recorrido/Esperas";

/**
 * Barra de avance del CV (RF-10): "75% de tu perfil".
 * Es un <progress> nativo: el ancho sale del atributo `value`, sin estilos en línea, que la CSP
 * de la app bloquea (style-src 'self'). Al final de lo avanzado va la punta blanca de la colita
 * (docs/IDENTIDAD.md); su posición se aplica con una ref.
 */
export function BarraAvance({ porcentaje }: { porcentaje: number }) {
  const punta = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (punta.current) punta.current.style.left = `${porcentaje}%`;
  }, [porcentaje]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <progress
          value={porcentaje}
          max={100}
          aria-label="Avance de tu perfil"
          className="block h-2 w-full appearance-none overflow-hidden rounded-full bg-sky-100 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-orange [&::-webkit-progress-bar]:bg-sky-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-orange"
        >
          {porcentaje}%
        </progress>
        {porcentaje > 0 && (
          <span ref={punta} className="punta-avance left-0">
            <PuntaColita className="block w-full" />
          </span>
        )}
      </div>
      <p className="text-sm text-ink-muted tabular-nums">{porcentaje}% de tu perfil</p>
    </div>
  );
}
