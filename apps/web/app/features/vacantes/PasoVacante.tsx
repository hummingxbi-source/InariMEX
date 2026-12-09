import { IconoRegresar, unir } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { type ClavePasoVacante, PASOS_PUBLICAR, rutaPaso } from "./textos";

/**
 * Encabezado de un paso de "Publicar vacante" (RF-20): regresar, cuatro tramos (uno por paso,
 * como D-015) y el título. `id` es nulo mientras la vacante no existe (paso 1 de una nueva).
 */
export function PasoVacante({
  paso,
  id,
  completos,
  descripcion,
  children,
}: {
  paso: ClavePasoVacante;
  id: string | null;
  completos: Partial<Record<ClavePasoVacante, boolean>>;
  descripcion: ReactNode;
  children: ReactNode;
}) {
  const indice = PASOS_PUBLICAR.findIndex((p) => p.clave === paso);
  const anterior = PASOS_PUBLICAR[indice - 1];
  return (
    <>
      <nav aria-label="Pasos para publicar la vacante" className="flex flex-col gap-4">
        <Link
          to={anterior && id ? rutaPaso(id, anterior.clave) : "/empresa"}
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
        >
          <IconoRegresar tamano={18} />
          {anterior ? anterior.titulo : "Mis vacantes"}
        </Link>
        <ol className="grid grid-cols-4 gap-1.5">
          {PASOS_PUBLICAR.map((p, i) => {
            const hecho = completos[p.clave] === true && i < indice;
            const actual = p.clave === paso;
            return (
              <li key={p.clave} aria-current={actual ? "step" : undefined}>
                <span className="sr-only">
                  {p.titulo}
                  {hecho ? ", listo" : actual ? ", paso actual" : ""}
                </span>
                <span
                  aria-hidden="true"
                  className={unir(
                    "block h-2 rounded-full",
                    hecho || actual ? "bg-orange" : "bg-sky-200",
                    actual && "ring-2 ring-navy ring-offset-2 ring-offset-paper",
                  )}
                />
              </li>
            );
          })}
        </ol>
      </nav>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-orange-texto">
          Paso {indice + 1} de {PASOS_PUBLICAR.length}
        </p>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {PASOS_PUBLICAR[indice]?.titulo}
        </h1>
        <p className="text-ink-soft">{descripcion}</p>
      </header>
      {children}
    </>
  );
}
