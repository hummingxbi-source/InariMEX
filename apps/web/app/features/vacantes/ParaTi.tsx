type Razon = { clave: string; cumple: "si" | "parcial" | "no"; texto: string };

import { clasesBoton, unir } from "@inarimex/ui";
import { Link } from "react-router";
import { NOMBRE_TURNO } from "../cv/textos";
import { BotonGuardar } from "./Guardar";
import { LogoEmpresa } from "./Marca";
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
  /** null: no se calcula (es de otro sector o el CV está a medias). */
  porcentaje: number | null;
  /** Salió en una búsqueda en todos los sectores y no es del suyo. */
  otroSector?: boolean;
  /** El logo de la empresa (lo sirve el Worker), o null si no tiene. */
  logoUrl: string | null;
};

const NOMBRE_RAZON: Record<string, string> = {
  zona: "zona",
  turno: "turno",
  sueldo: "sueldo",
  habilidades: "habilidades",
  experiencia: "experiencia",
  escolaridad: "estudios",
};

/** "zona, turno y sueldo": en qué coincide la vacante con el CV. null si en nada. */
export function enQueCoincides(razones: { clave: string; cumple: string }[]): string | null {
  const si = razones.filter((r) => r.cumple === "si").map((r) => NOMBRE_RAZON[r.clave] ?? r.clave);
  if (si.length <= 1) return si[0] ?? null;
  return `${si.slice(0, -1).join(", ")} y ${si.at(-1)}`;
}

const lugarYTurno = (v: ResumenParaTi) =>
  [v.municipio, v.turno ? NOMBRE_TURNO[v.turno] : null].filter(Boolean).join(" · ");

/**
 * Tarjeta de una vacante en una lista vertical (Inicio, Vacantes y Guardadas). Cada dato va
 * siempre en el mismo lugar para comparar bajando la vista: puesto, empresa, sueldo, lugar y turno.
 * Toda la tarjeta abre la vacante; el corazón va aparte.
 */
export function TarjetaParaTi({ v, guardada }: { v: ResumenParaTi; guardada: boolean }) {
  return (
    <article className="presionable tarjeta-vacante relative flex h-full flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4">
      <div className="flex items-start gap-3">
        <LogoEmpresa empresa={v.empresaNombre} logoUrl={v.logoUrl} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-semibold text-navy">
            <Link to={`/candidato/vacantes/${v.id}`} className="after:absolute after:inset-0">
              {v.titulo}
            </Link>
          </h3>
          <p className="text-sm text-ink-soft">{v.empresaNombre}</p>
        </div>
        <BotonGuardar
          vacanteId={v.id}
          guardada={guardada}
          titulo={v.titulo}
          className="relative z-10 -mt-2 -mr-2"
        />
      </div>
      <div>
        <p className="font-semibold text-navy tabular-nums">
          {rangoDeSueldo(v.sueldoMin, v.sueldoMax)}
        </p>
        <p className="flex flex-wrap justify-between gap-x-3 text-sm text-ink-soft">
          <span>{lugarYTurno(v)}</span>
          {v.porcentaje !== null && (
            <span className="font-semibold text-orange-texto tabular-nums">
              {v.porcentaje}% contigo
            </span>
          )}
          {v.otroSector && <span>Otro sector</span>}
        </p>
      </div>
    </article>
  );
}

/** La vacante que más le queda, en grande y con el único botón principal del Inicio. */
export function TarjetaPrincipal({
  v,
  guardada,
  coincideEn,
}: {
  v: ResumenParaTi;
  guardada: boolean;
  coincideEn: string | null;
}) {
  return (
    <article className="presionable tarjeta-vacante relative flex flex-col gap-4 rounded-tarjeta bg-sky-200 p-5 text-navy lg:p-7">
      <div className="flex items-center gap-3">
        <LogoEmpresa empresa={v.empresaNombre} logoUrl={v.logoUrl} />
        <p className="min-w-0 flex-1 leading-snug font-medium">{v.empresaNombre}</p>
        <BotonGuardar
          vacanteId={v.id}
          guardada={guardada}
          titulo={v.titulo}
          className="relative z-10 -mr-2 [&_button]:text-navy"
        />
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-2xl leading-tight font-semibold tracking-tight text-balance">
          {v.titulo}
        </h3>
        <div>
          <p className="text-lg font-semibold tabular-nums">
            {rangoDeSueldo(v.sueldoMin, v.sueldoMax)}
          </p>
          <p>{lugarYTurno(v)}</p>
        </div>
      </div>
      {v.porcentaje !== null && (
        <p className="border-t border-sky-300 pt-3 text-sm">
          <span className="font-semibold tabular-nums">{v.porcentaje}% contigo.</span>
          {coincideEn && ` Coincide en ${coincideEn}.`}
        </p>
      )}
      <Link
        to={`/candidato/vacantes/${v.id}`}
        aria-label={`Ver vacante: ${v.titulo}`}
        className={unir(clasesBoton("principal", true), "after:absolute after:inset-0")}
      >
        Ver vacante
      </Link>
    </article>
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
