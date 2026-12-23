import { clasesBoton, IconoFlecha, IconoPalomita, unir } from "@inarimex/ui";
import { Link } from "react-router";
import { PuntaColita } from "../recorrido/Esperas";

/**
 * "Para empezar a contratar" (D-076): lo que le falta a una empresa nueva, en orden, en su Inicio.
 * Empieza con lo que ya hizo palomeado (crear la cuenta y los datos de la empresa): ver avance real
 * desde el principio ayuda a terminar. El primer pendiente es el botón principal de la pantalla.
 */
export type PasoInicial = {
  clave: string;
  titulo: string;
  texto: string;
  hecho: boolean;
  ruta: string;
};

export function ParaEmpezar({ pasos }: { pasos: PasoInicial[] }) {
  const hechos = pasos.filter((p) => p.hecho).length;
  const siguiente = pasos.find((p) => !p.hecho);
  if (!siguiente) return null;
  return (
    <section
      aria-labelledby="para-empezar"
      className="flex flex-col gap-5 rounded-tarjeta border border-mist bg-paper-2 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="para-empezar" className="text-xl font-semibold text-navy">
            Para empezar a contratar
          </h2>
          <span className="shrink-0 text-sm font-medium text-ink-muted tabular-nums">
            {hechos} de {pasos.length}
          </span>
        </div>
        <div className="relative h-1.5 rounded-full bg-mist" aria-hidden="true">
          <div
            data-hechos={hechos}
            data-total={pasos.length}
            className="avance-inicio absolute inset-y-0 left-0 rounded-full bg-orange"
          >
            <PuntaColita className="absolute -top-[5px] -right-2 w-4" />
          </div>
        </div>
      </div>
      <ol className="flex flex-col">
        {pasos.map((p) => {
          const esSiguiente = p === siguiente;
          return (
            <li
              key={p.clave}
              className="flex items-start gap-3 border-t border-mist py-3 first:border-t-0"
            >
              <span
                aria-hidden="true"
                className={unir(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
                  p.hecho ? "bg-cumple-fondo text-cumple" : "border border-mist text-ink-muted",
                )}
              >
                {p.hecho && <IconoPalomita tamano={16} />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className={unir("font-medium", p.hecho ? "text-ink-muted" : "text-navy")}>
                  {p.titulo}
                  <span className="sr-only">{p.hecho ? ", listo" : ", pendiente"}</span>
                </p>
                {!p.hecho && <p className="text-sm text-ink-soft">{p.texto}</p>}
                {esSiguiente && (
                  <Link to={p.ruta} className={unir(clasesBoton("principal"), "mt-3 self-start")}>
                    {p.titulo}
                    <IconoFlecha tamano={18} />
                  </Link>
                )}
              </div>
              {!p.hecho && !esSiguiente && (
                <Link
                  to={p.ruta}
                  aria-label={p.titulo}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-sky-600 hover:bg-sky-100"
                >
                  <IconoFlecha tamano={18} />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
