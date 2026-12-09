import { IconoRegresar } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { BarraAvance } from "./BarraAvance";
import { type ClavePaso, PASOS } from "./textos";

/** Encabezado y cuerpo de un paso del asistente de CV (RF-10). */
export function PasoCv({
  paso,
  porcentaje,
  pasosHechos,
  descripcion,
  children,
}: {
  paso: ClavePaso;
  porcentaje: number;
  pasosHechos: Record<ClavePaso, boolean>;
  descripcion: ReactNode;
  children: ReactNode;
}) {
  const indice = PASOS.findIndex((p) => p.clave === paso);
  const anterior = PASOS[indice - 1];
  const actual = PASOS[indice];
  return (
    <>
      <nav aria-label="Pasos de tu CV" className="flex flex-col gap-4">
        <Link
          to={anterior?.ruta ?? "/candidato"}
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
        >
          <IconoRegresar tamano={18} />
          {anterior ? anterior.titulo : "Mi inicio"}
        </Link>
        <BarraAvance porcentaje={porcentaje} pasosHechos={pasosHechos} actual={paso} />
      </nav>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-orange-texto">
          Paso {indice + 1} de {PASOS.length}
        </p>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{actual?.titulo}</h1>
        <p className="text-ink-soft">{descripcion}</p>
      </header>
      {children}
    </>
  );
}

/** Ruta del paso que sigue a este. */
export function rutaSiguiente(paso: ClavePaso): string {
  const indice = PASOS.findIndex((p) => p.clave === paso);
  return PASOS[indice + 1]?.ruta ?? "/candidato";
}
