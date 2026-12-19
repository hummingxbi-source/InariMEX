import { IconoRegresar, unir } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";

// Encabezado de los pasos del registro de empresa (RF-110): mismos tramos que "Publicar vacante".
const PASOS = [
  { clave: "locales", titulo: "Cuéntame qué buscas" },
  { clave: "empresa", titulo: "Tu empresa" },
  { clave: "verificacion", titulo: "Verifica tu empresa" },
] as const;

export function PasoRegistro({
  paso,
  titulo,
  regresar,
  descripcion,
}: {
  paso: (typeof PASOS)[number]["clave"];
  titulo?: string;
  regresar?: string;
  descripcion: ReactNode;
}) {
  const indice = PASOS.findIndex((p) => p.clave === paso);
  return (
    <>
      <nav aria-label="Pasos del registro" className="flex flex-col gap-4">
        {regresar && (
          <Link
            to={regresar}
            className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
          >
            <IconoRegresar tamano={18} />
            Regresar
          </Link>
        )}
        <ol className="grid grid-cols-3 gap-1.5">
          {PASOS.map((p, i) => (
            <li key={p.clave} aria-current={i === indice ? "step" : undefined}>
              <span className="sr-only">
                {p.titulo}
                {i < indice ? ", listo" : i === indice ? ", paso actual" : ""}
              </span>
              <span
                aria-hidden="true"
                className={unir(
                  "block h-2 rounded-full",
                  i <= indice ? "bg-orange" : "bg-sky-200",
                  i === indice && "ring-2 ring-navy ring-offset-2 ring-offset-paper",
                )}
              />
            </li>
          ))}
        </ol>
      </nav>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-orange-texto">
          Paso {indice + 1} de {PASOS.length}
        </p>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {titulo ?? PASOS[indice]?.titulo}
        </h1>
        <p className="text-ink-soft">{descripcion}</p>
      </header>
    </>
  );
}
