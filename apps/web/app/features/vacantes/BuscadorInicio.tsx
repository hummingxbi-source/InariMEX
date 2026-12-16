import type { Turno } from "@inarimex/esquemas";
import { Form, Link } from "react-router";
import { NOMBRE_TURNO } from "../cv/textos";

/** Buscar desde el Inicio: lleva a la pestaña Vacantes con la búsqueda hecha (RF-31). */
export function BuscadorInicio({
  atajos,
  guardadas,
}: {
  atajos: { municipio: string | null; turno: Turno | null };
  guardadas: number;
}) {
  const enlaces = [
    atajos.municipio && {
      texto: `En ${atajos.municipio}`,
      ruta: `/candidato/vacantes?${new URLSearchParams({ municipio: atajos.municipio })}`,
    },
    atajos.turno && {
      texto: NOMBRE_TURNO[atajos.turno],
      ruta: `/candidato/vacantes?${new URLSearchParams({ turno: atajos.turno })}`,
    },
    guardadas > 0 && {
      texto: `Guardadas (${guardadas})`,
      ruta: "/candidato/vacantes/guardadas",
    },
  ].filter((x) => typeof x === "object" && x !== null);
  return (
    <div className="flex flex-col gap-3">
      <Form method="get" action="/candidato/vacantes" role="search" className="relative">
        <input
          type="search"
          name="q"
          required
          maxLength={80}
          enterKeyHint="search"
          aria-label="Buscar vacantes por puesto, empresa o habilidad"
          placeholder="Puesto o empresa"
          className="h-13 w-full rounded-campo bg-paper-2 pr-14 pl-4 text-base text-navy placeholder:text-ink-muted"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="presionable absolute top-1 right-1 flex size-11 items-center justify-center rounded-campo bg-navy text-paper-2"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="m15 15 5 5" />
          </svg>
        </button>
      </Form>
      {enlaces.length > 0 && (
        <nav aria-label="Atajos" className="flex flex-wrap gap-2">
          {enlaces.map((e) => (
            <Link
              key={e.ruta}
              to={e.ruta}
              className="presionable inline-flex min-h-11 items-center rounded-full border border-sky-500 bg-navy-900 px-4 text-sm font-medium text-paper-2"
            >
              {e.texto}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
