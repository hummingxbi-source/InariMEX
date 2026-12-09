import { unir } from "@inarimex/ui";
import { type ClavePaso, PASOS } from "./textos";

/**
 * Barra de avance del CV (RF-10): cinco tramos, uno por paso del asistente, y "75% de tu perfil".
 * Un tramo naranja es un paso listo; el paso en el que estás lleva un contorno azul marino.
 * "Diseño" siempre tiene uno elegido, así que su tramo se llena cuando el CV está completo.
 */
export function BarraAvance({
  porcentaje,
  pasosHechos,
  actual,
}: {
  porcentaje: number;
  pasosHechos: Record<ClavePaso, boolean>;
  actual?: ClavePaso;
}) {
  const hecho = (clave: ClavePaso) =>
    clave === "diseno" ? porcentaje === 100 : Boolean(pasosHechos[clave]);
  return (
    <div className="flex flex-col gap-1.5">
      <ol aria-label="Avance de tu perfil" className="flex gap-1.5">
        {PASOS.map((paso) => (
          <li
            key={paso.clave}
            aria-label={`${paso.titulo}: ${hecho(paso.clave) ? "listo" : "falta"}`}
            aria-current={paso.clave === actual ? "step" : undefined}
            className={unir(
              "h-2 flex-1 rounded-full transition-colors duration-500",
              hecho(paso.clave) ? "bg-orange" : "bg-sky-100",
              paso.clave === actual && "outline-2 outline-offset-2 outline-navy",
            )}
          />
        ))}
      </ol>
      <p className="text-sm text-ink-muted tabular-nums">{porcentaje}% de tu perfil</p>
    </div>
  );
}
