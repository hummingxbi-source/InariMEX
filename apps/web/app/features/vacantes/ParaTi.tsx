type Razon = { clave: string; cumple: "si" | "parcial" | "no"; texto: string };

import { unir } from "@inarimex/ui";
import { Link } from "react-router";
import { NOMBRE_TURNO } from "../cv/textos";
import { BotonGuardar } from "./Guardar";
import { claseMarca, FondoMarca, LogoEmpresa, sueldoCorto } from "./Marca";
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

// ---------------------------------------------------------------------------------------------
// Inicio del candidato: carteles de las que más le quedan y, abajo, todas las demás en una sola
// columna para seguir bajando (como un muro de publicaciones).
// ---------------------------------------------------------------------------------------------

export type VacanteDeInicio = ResumenParaTi & {
  /** Lo que piden, en corto: escolaridad, experiencia y algunas habilidades. */
  piden: string[];
  guardada: boolean;
  /** El logo de la empresa (lo sirve el Worker), o null si no tiene. */
  logoUrl: string | null;
};

const UN_DIA = 24 * 60 * 60 * 1000;

/** "Hoy", "Ayer", "Hace 3 días". */
export function haceCuanto(publicadaEn: string | null, ahora = Date.now()): string | null {
  if (!publicadaEn) return null;
  const dias = Math.floor((ahora - new Date(publicadaEn).getTime()) / UN_DIA);
  if (dias <= 0) return "Hoy";
  if (dias === 1) return "Ayer";
  return `Hace ${dias} días`;
}

/** Cartel grande del color de la empresa, para el carrusel de "Las que más te quedan". */
export function CartelParaTi({ v }: { v: VacanteDeInicio }) {
  const detalle = [v.turno ? NOMBRE_TURNO[v.turno] : null, v.municipio].filter(Boolean).join(" · ");
  return (
    <article
      className={unir(
        "relative isolate flex min-h-[19rem] w-[82vw] max-w-[20rem] shrink-0 snap-start flex-col overflow-hidden rounded-[24px] p-5",
        claseMarca(v.empresaNombre),
      )}
    >
      <FondoMarca logoUrl={v.logoUrl} />
      <Link to={`/candidato/vacantes/${v.id}`} className="flex flex-1 flex-col">
        <span className="flex items-center justify-between">
          <LogoEmpresa empresa={v.empresaNombre} logoUrl={v.logoUrl} borde />
          {esNueva(v.publicadaEn) && (
            <span className="rounded-full bg-paper-2 px-2.5 py-0.5 text-xs font-semibold text-navy">
              Nueva
            </span>
          )}
        </span>
        <span className="mt-4 text-sm opacity-90">{v.empresaNombre}</span>
        <span className="text-2xl leading-tight font-semibold tracking-tight">{v.titulo}</span>
        <span className="mt-auto pt-5 text-[2.1rem] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
          {sueldoCorto(v.sueldoMin, v.sueldoMax)}
        </span>
        <span className="mt-1.5 text-sm opacity-90">al mes{detalle ? ` · ${detalle}` : ""}</span>
      </Link>
      <span className="mt-4 flex items-center justify-between border-t border-paper-2/30 pt-2">
        <span className="font-semibold tabular-nums">
          {v.porcentaje !== null ? `Coincides ${v.porcentaje}%` : ""}
        </span>
        <BotonGuardar vacanteId={v.id} guardada={v.guardada} titulo={v.titulo} claro />
      </span>
    </article>
  );
}

/** Una vacante en el muro: la empresa arriba, el cartel y, abajo, lo que piden. */
export function PublicacionVacante({ v }: { v: VacanteDeInicio }) {
  const cuando = haceCuanto(v.publicadaEn);
  return (
    <article className="flex flex-col gap-3 border-b border-mist pb-5">
      <header className="flex items-center gap-3">
        <LogoEmpresa empresa={v.empresaNombre} logoUrl={v.logoUrl} tamano="chico" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold text-navy">{v.empresaNombre}</span>
          <span className="text-sm text-ink-muted">
            {[v.municipio, cuando].filter(Boolean).join(" · ")}
          </span>
        </span>
        {esNueva(v.publicadaEn) && (
          <span className="text-sm font-semibold text-orange-texto">Nueva</span>
        )}
      </header>
      <Link
        to={`/candidato/vacantes/${v.id}`}
        className={unir(
          "relative isolate flex aspect-[4/3] flex-col justify-end gap-2 overflow-hidden rounded-[20px] p-5",
          claseMarca(v.empresaNombre),
        )}
      >
        <FondoMarca logoUrl={v.logoUrl} />
        <span className="text-2xl leading-tight font-semibold tracking-tight">{v.titulo}</span>
        <span className="text-[2.1rem] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums">
          {sueldoCorto(v.sueldoMin, v.sueldoMax)}
        </span>
        <span className="text-sm opacity-90">
          al mes{v.turno ? ` · ${NOMBRE_TURNO[v.turno]}` : ""}
        </span>
      </Link>
      <div className="-mt-1 flex items-center gap-2">
        <BotonGuardar vacanteId={v.id} guardada={v.guardada} titulo={v.titulo} />
        {v.porcentaje !== null && (
          <span className="font-semibold text-navy tabular-nums">{v.porcentaje}% para ti</span>
        )}
        <Link
          to={`/candidato/vacantes/${v.id}`}
          className="ml-auto font-semibold text-sky-600 hover:underline"
        >
          Ver vacante
        </Link>
      </div>
      {v.piden.length > 0 && (
        <p className="-mt-1 text-ink-soft">
          <span className="font-semibold text-navy">Piden: </span>
          {v.piden.join(" · ")}
        </p>
      )}
    </article>
  );
}
