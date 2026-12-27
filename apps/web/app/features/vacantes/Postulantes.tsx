import { unir } from "@inarimex/ui";
import { Link } from "react-router";

// Piezas de la bandeja de postulantes (Parte B, RF-40 a RF-42). Tono sobrio y solo la paleta
// (D-013): azul mientras avanza, naranja en entrevista, azul marino al contratar y contorno gris
// al descartar.

export type EstadoPostulante =
  | "enviada"
  | "vista"
  | "en_revision"
  | "entrevista"
  | "contratado"
  | "descartado"
  | "retirada";

export type ClavePestana = "nuevos" | "en_revision" | "entrevista" | "contratados" | "descartados";

export const NOMBRE_PESTANA: Record<ClavePestana, string> = {
  nuevos: "Nuevos",
  en_revision: "En revisión",
  entrevista: "Entrevista",
  contratados: "Contratados",
  descartados: "Descartados",
};

export const NOMBRE_ESTADO_POSTULANTE: Record<EstadoPostulante, string> = {
  enviada: "Nuevo",
  vista: "Visto",
  en_revision: "En revisión",
  entrevista: "Entrevista",
  contratado: "Contratado",
  descartado: "Descartado",
  retirada: "Se retiró",
};

/** Lo que dice el botón para pasar al siguiente estado. */
export const ACCION_AVANZAR: Record<"en_revision" | "entrevista" | "contratado", string> = {
  en_revision: "Pasar a revisión",
  entrevista: "Invitar a entrevista",
  contratado: "Marcar como contratado",
};

const ESTILO: Record<EstadoPostulante, string> = {
  enviada: "bg-orange-100 text-orange-texto",
  vista: "bg-sky-100 text-navy",
  en_revision: "bg-sky-200 text-navy",
  entrevista: "bg-orange-100 text-orange-texto",
  contratado: "bg-navy text-paper-2",
  descartado: "border border-mist text-ink-muted",
  retirada: "border border-mist text-ink-muted",
};

export function InsigniaPostulante({ estado }: { estado: EstadoPostulante }) {
  return (
    <span
      className={unir(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-sm font-medium",
        ESTILO[estado],
      )}
    >
      {NOMBRE_ESTADO_POSTULANTE[estado]}
    </span>
  );
}

/** "AF" de "Ana Ficticia". Sin nombre, un guion. */
export function iniciales(nombre: string | null): string {
  if (!nombre) return "–";
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase() || "–";
}

export function Iniciales({ nombre }: { nombre: string | null }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sky-100 text-lg font-semibold text-navy"
    >
      {iniciales(nombre)}
    </span>
  );
}

/** "2 años de experiencia", "8 meses de experiencia" o "Sin experiencia". */
export function textoExperiencia(meses: number, sinExperiencia: boolean): string {
  if (meses === 0) return sinExperiencia ? "Sin experiencia" : "Sin experiencia registrada";
  if (meses < 12) return `${meses} ${meses === 1 ? "mes" : "meses"} de experiencia`;
  const anios = Math.floor(meses / 12);
  return `${anios} ${anios === 1 ? "año" : "años"} de experiencia`;
}

export type RenglonPostulante = {
  postulacionId: string;
  estado: EstadoPostulante;
  coincidencia: number;
  nombre: string | null;
  municipio: string | null;
  ultimaExperiencia: string | null;
  experiencia: string;
  tieneFoto: boolean;
  /** RN-15: false = no cumple las preguntas de descarte (no se rechaza, se marca). */
  cumpleDescarte?: boolean | null;
};

/** Qué tanto coincide, como un anillo que se llena en naranja: se compara de un vistazo. */
export function AnilloCoincidencia({ valor }: { valor: number }) {
  const r = 20;
  const vuelta = 2 * Math.PI * r;
  const lleno = Math.max(0, Math.min(100, valor)) / 100;
  return (
    <span className="relative flex size-14 shrink-0 items-center justify-center">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="24" cy="24" r={r} fill="none" strokeWidth="4" className="stroke-sky-100" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${vuelta * lleno} ${vuelta}`}
          className="stroke-orange"
        />
      </svg>
      <span className="text-sm font-semibold text-navy tabular-nums">
        {valor}
        <span className="text-xs">%</span>
      </span>
      <span className="sr-only">de coincidencia</span>
    </span>
  );
}

/**
 * Un postulante en la bandeja (D-102): su cara o iniciales, lo que más dice de él y qué tanto
 * coincide con la vacante, en un anillo a la derecha.
 */
export function TarjetaPostulante({ vacanteId, p }: { vacanteId: string; p: RenglonPostulante }) {
  return (
    <Link
      to={`/empresa/vacantes/${vacanteId}/postulantes/${p.postulacionId}`}
      className="presionable flex items-center gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 transition-colors hover:border-sky-300 focus-visible:outline-3 focus-visible:outline-sky-500"
    >
      {p.tieneFoto ? (
        <img
          src={`/empresa/vacantes/${vacanteId}/postulantes/${p.postulacionId}/foto`}
          alt=""
          loading="lazy"
          className="size-14 shrink-0 rounded-full object-cover"
        />
      ) : (
        <Iniciales nombre={p.nombre} />
      )}
      <div className="flex min-w-0 grow flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-navy">{p.nombre ?? "Sin nombre"}</h3>
          <InsigniaPostulante estado={p.estado} />
          {p.cumpleDescarte === false && (
            <span className="inline-flex shrink-0 items-center rounded-full border border-mist px-2.5 py-0.5 text-sm font-medium text-ink-muted">
              No cumple
            </span>
          )}
        </div>
        <p className="text-ink-soft">{[p.experiencia, p.municipio].filter(Boolean).join(" · ")}</p>
        {p.ultimaExperiencia && (
          <p className="truncate text-sm text-ink-muted">{p.ultimaExperiencia}</p>
        )}
      </div>
      <AnilloCoincidencia valor={p.coincidencia} />
    </Link>
  );
}
