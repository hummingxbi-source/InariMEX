type Razon = { clave: string; cumple: "si" | "parcial" | "no"; texto: string };

import { unir } from "@inarimex/ui";
import { Link } from "react-router";
import { NOMBRE_TURNO } from "../cv/textos";
import { rangoDeSueldo } from "./textos";

// Piezas de "Vacantes para ti" (Parte A, RF-30 y RF-32). Viven junto a las de B porque muestran
// vacantes, pero las usa el candidato.

export type ResumenParaTi = {
  id: string;
  titulo: string;
  empresaNombre: string;
  municipio: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: keyof typeof NOMBRE_TURNO | null;
  publicadaEn: string | null;
  /** null: es de otro sector (salió en una búsqueda en "todos"), así que no se calcula. */
  porcentaje: number | null;
};

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;

export function esNueva(publicadaEn: string | null, ahora = Date.now()): boolean {
  return publicadaEn !== null && ahora - new Date(publicadaEn).getTime() < SIETE_DIAS;
}

/** "85 % para ti": qué tanto te queda la vacante. */
export function InsigniaCoincidencia({ porcentaje }: { porcentaje: number }) {
  return (
    <span className="inline-flex items-center self-start rounded-full bg-navy px-2.5 py-0.5 text-sm font-semibold text-paper-2 tabular-nums">
      {porcentaje}% para ti
    </span>
  );
}

export function TarjetaParaTi({
  v,
  conCorazon = false,
}: {
  v: ResumenParaTi;
  conCorazon?: boolean;
}) {
  return (
    <Link
      to={`/candidato/vacantes/${v.id}`}
      className={unir(
        "flex flex-col gap-1.5 rounded-tarjeta border border-mist bg-paper-2 p-4 transition-colors hover:border-sky-300",
        // Deja lugar al corazón, que va encima de la tarjeta (no adentro del enlace).
        conCorazon && "pr-14",
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        {v.porcentaje !== null ? (
          <InsigniaCoincidencia porcentaje={v.porcentaje} />
        ) : (
          <span className="rounded-full border border-mist px-2.5 py-0.5 text-sm font-semibold text-ink-soft">
            Otro sector
          </span>
        )}
        {esNueva(v.publicadaEn) && (
          <span className="rounded-full border border-orange px-2.5 py-0.5 text-sm font-semibold text-orange-texto">
            Nueva
          </span>
        )}
      </span>
      <span className="text-lg font-semibold text-navy">{v.titulo}</span>
      <span className="text-ink-soft">
        {v.municipio ? `${v.empresaNombre} · ${v.municipio}` : v.empresaNombre}
      </span>
      <span className="text-ink-soft">
        {rangoDeSueldo(v.sueldoMin, v.sueldoMax)}
        {v.turno ? ` · ${NOMBRE_TURNO[v.turno]}` : ""}
      </span>
    </Link>
  );
}

const MARCA: Record<Razon["cumple"], { simbolo: string; clases: string; lector: string }> = {
  si: { simbolo: "✓", clases: "bg-navy text-orange", lector: "Cumple" },
  parcial: { simbolo: "~", clases: "bg-sky-100 text-navy", lector: "En parte" },
  no: { simbolo: "!", clases: "border border-orange-texto text-orange-texto", lector: "No cumple" },
};

/** RF-32 · "Por qué va contigo": cada factor de la coincidencia, con lo que cumples y lo que no. */
export function PorQueVaContigo({ razones }: { razones: Razon[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {razones.map((r) => (
        <li key={r.clave} className="flex items-start gap-2.5 text-navy">
          <span
            aria-hidden="true"
            className={unir(
              "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-bold",
              MARCA[r.cumple].clases,
            )}
          >
            {MARCA[r.cumple].simbolo}
          </span>
          <span>
            <span className="sr-only">{MARCA[r.cumple].lector}: </span>
            {r.texto}
          </span>
        </li>
      ))}
    </ul>
  );
}
