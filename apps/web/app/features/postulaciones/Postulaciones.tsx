import { unir } from "@inarimex/ui";
import { Link } from "react-router";
import { NOMBRE_TURNO } from "../cv/textos";
import { rangoDeSueldo } from "../vacantes/textos";

// Piezas de "Mis postulaciones" (Parte A, RF-36). Nombres amables de cada estado (RN-18) y solo
// colores de la paleta (D-013): azul mientras avanza, naranja en la entrevista, azul marino al
// contratar y contorno gris cuando terminó sin contratar.

export type Estado =
  | "enviada"
  | "vista"
  | "en_revision"
  | "entrevista"
  | "contratado"
  | "descartado"
  | "retirada";

export const ESTADO_PARA_TI: Record<Estado, { nombre: string; texto: string }> = {
  enviada: { nombre: "Enviada", texto: "Tu postulación le llegó a la empresa." },
  vista: { nombre: "La vieron", texto: "La empresa ya vio tu postulación." },
  en_revision: { nombre: "En revisión", texto: "La empresa está revisando tu perfil." },
  entrevista: { nombre: "Entrevista", texto: "La empresa quiere entrevistarte." },
  contratado: { nombre: "¡Te contrataron!", texto: "La empresa te eligió para el puesto." },
  descartado: {
    nombre: "Siguieron con otros perfiles",
    texto: "La empresa siguió con otros perfiles. Hay más vacantes que te quedan.",
  },
  retirada: { nombre: "La retiraste", texto: "Retiraste tu postulación." },
};

const ESTILO: Record<Estado, string> = {
  enviada: "bg-sky-100 text-navy",
  vista: "bg-sky-100 text-navy",
  en_revision: "bg-sky-200 text-navy",
  entrevista: "bg-orange-100 text-orange-texto",
  contratado: "bg-navy text-paper-2",
  descartado: "border border-mist text-ink-muted",
  retirada: "border border-mist text-ink-muted",
};

export function EstadoChip({ estado }: { estado: Estado }) {
  return (
    <span
      className={unir(
        "inline-flex items-center self-start rounded-full px-2.5 py-0.5 text-sm font-semibold",
        ESTILO[estado],
      )}
    >
      {ESTADO_PARA_TI[estado].nombre}
    </span>
  );
}

const fecha = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  timeZone: "America/Mexico_City",
});

/** "8 dic." en la zona de México, igual en el servidor y en el navegador. */
export const fechaCorta = (iso: string) => fecha.format(new Date(iso));

export type ResumenPostulacion = {
  id: string;
  estado: Estado;
  titulo: string;
  empresaNombre: string;
  municipio: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: keyof typeof NOMBRE_TURNO | null;
  actualizadaEn: string;
};

export function TarjetaPostulacion({ p }: { p: ResumenPostulacion }) {
  return (
    <Link
      to={`/candidato/postulaciones/${p.id}`}
      className="flex flex-col gap-1.5 rounded-tarjeta border border-mist bg-paper-2 p-4 transition-colors hover:border-sky-300"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <EstadoChip estado={p.estado} />
        <span className="text-sm text-ink-muted">{fechaCorta(p.actualizadaEn)}</span>
      </div>
      <h3 className="text-lg font-semibold text-navy">{p.titulo}</h3>
      <p className="text-ink-soft">{[p.empresaNombre, p.municipio].filter(Boolean).join(" · ")}</p>
      <p className="text-ink-soft">
        {[rangoDeSueldo(p.sueldoMin, p.sueldoMax), p.turno ? NOMBRE_TURNO[p.turno] : null]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </Link>
  );
}

export type Paso = { estado: Estado; nota: string | null; porEmpresa: boolean; fecha: string };

/** Línea de tiempo (RF-36): un punto por cambio, el último resaltado. */
export function LineaDeTiempo({ pasos }: { pasos: Paso[] }) {
  return (
    <ol className="flex flex-col">
      {pasos.map((paso, i) => {
        const ultimo = i === pasos.length - 1;
        return (
          <li key={`${paso.estado}-${paso.fecha}`} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                aria-hidden="true"
                className={unir(
                  "mt-1.5 size-3 shrink-0 rounded-full",
                  ultimo ? "bg-orange" : "bg-sky-300",
                )}
              />
              {!ultimo && <span aria-hidden="true" className="w-0.5 grow bg-sky-200" />}
            </div>
            <div className={unir("flex flex-col pb-5", ultimo && "pb-0")}>
              <p className="font-semibold text-navy">
                {ESTADO_PARA_TI[paso.estado].nombre}
                <span className="ml-2 text-sm font-normal text-ink-muted">
                  {fechaCorta(paso.fecha)}
                </span>
              </p>
              <p className="text-ink-soft">{ESTADO_PARA_TI[paso.estado].texto}</p>
              {paso.nota && (
                <p className="mt-1 rounded-campo bg-sky-100 px-3 py-2 text-ink-soft">
                  {paso.porEmpresa ? "La empresa dice: " : ""}
                  {paso.nota}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
