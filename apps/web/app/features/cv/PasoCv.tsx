import { IconoRegresar } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Zorro } from "../recorrido/Zorro";
import { BarraAvance } from "./BarraAvance";
import { type ClavePaso, PASOS } from "./textos";

/** Encabezado y cuerpo de un paso del asistente de CV (RF-10). */
export function PasoCv({
  paso,
  porcentaje,
  pasosHechos,
  descripcion,
  children,
  alRegresar,
  titulo,
  extra,
}: {
  paso: ClavePaso;
  porcentaje: number;
  pasosHechos: Record<ClavePaso, boolean>;
  descripcion: ReactNode;
  children: ReactNode;
  /** Si el paso tiene preguntas internas, "atrás" regresa a la anterior en vez de cambiar de ruta. */
  alRegresar?: (() => void) | undefined;
  /** Título propio de una pregunta interna (si no, el del paso). */
  titulo?: ReactNode;
  /** Algo junto al "Paso N de 5" (p. ej. los puntitos de las preguntas internas). */
  extra?: ReactNode;
}) {
  const indice = PASOS.findIndex((p) => p.clave === paso);
  const anterior = PASOS[indice - 1];
  const actual = PASOS[indice];
  return (
    // Celular: todo en una columna. Computadora: el avance y el zorro fijos a la izquierda y el
    // formulario a la derecha, para usar el ancho sin estirar los campos.
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-x-16">
      <div className="flex flex-col gap-6 lg:sticky lg:top-8 lg:rounded-tarjeta lg:border lg:border-mist lg:bg-paper-2 lg:p-6">
        <nav aria-label="Pasos de tu CV" className="flex flex-col gap-4">
          {alRegresar ? (
            <button
              type="button"
              onClick={alRegresar}
              className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
            >
              <IconoRegresar tamano={18} />
              Atrás
            </button>
          ) : (
            <Link
              to={anterior?.ruta ?? "/candidato"}
              className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
            >
              <IconoRegresar tamano={18} />
              {anterior ? anterior.titulo : "Mi inicio"}
            </Link>
          )}
          <BarraAvance porcentaje={porcentaje} pasosHechos={pasosHechos} actual={paso} />
        </nav>
        <header className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-orange-texto">
              Paso {indice + 1} de {PASOS.length}
            </p>
            {extra}
          </div>
          <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
            {titulo ?? actual?.titulo}
          </h1>
          {typeof descripcion === "string" ? (
            // El zorro acompaña cada paso con una línea corta (guía, sin festejar: eso es al final).
            <p key={paso} className="zorro-asoma mt-2 flex items-end gap-3">
              <Zorro className="w-11 shrink-0 lg:w-16" />
              <span className="rounded-tarjeta border border-mist bg-paper-2 px-3 py-2 text-base text-ink-soft">
                {descripcion}
              </span>
            </p>
          ) : (
            <div className="text-ink-soft">{descripcion}</div>
          )}
        </header>
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:max-w-2xl">{children}</div>
    </div>
  );
}

/** Ruta del paso que sigue a este. */
export function rutaSiguiente(paso: ClavePaso): string {
  const indice = PASOS.findIndex((p) => p.clave === paso);
  return PASOS[indice + 1]?.ruta ?? "/candidato";
}
