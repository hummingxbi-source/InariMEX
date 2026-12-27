import { unir } from "@inarimex/ui";
import { Link } from "react-router";
import type { NOMBRE_TURNO } from "../cv/textos";
import { LogoEmpresa } from "../vacantes/Marca";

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

// Sin pastillas de color: un punto y el nombre del estado (D-013, sin etiquetas genéricas).
const PUNTO: Record<Estado, string> = {
  enviada: "bg-sky-500",
  vista: "bg-sky-500",
  en_revision: "bg-navy",
  entrevista: "bg-orange",
  contratado: "bg-cumple",
  descartado: "bg-mist",
  retirada: "bg-mist",
};

export function EstadoChip({ estado }: { estado: Estado }) {
  return (
    <span className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-navy">
      <span aria-hidden="true" className={unir("size-2 rounded-full", PUNTO[estado])} />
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

const diaDeVuelta = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  timeZone: "America/Mexico_City",
});
const horaDeVuelta = new Intl.DateTimeFormat("es-MX", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

/**
 * "Podrás volver a postularte el jueves 8 a las 10:30 a.m.", en la hora del centro de México. Se redondea
 * al minuto que sigue: a esa hora la base ya lo deja.
 */
export function textoDeEspera(iso: string): string {
  const minuto = 60_000;
  const d = new Date(Math.ceil(Date.parse(iso) / minuto) * minuto);
  const partes = diaDeVuelta.formatToParts(d);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  const hora = horaDeVuelta.format(d).replace(/\s/g, " ");
  const articulo = hora.startsWith("1:") ? "a la" : "a las";
  // "a.m." ya trae su punto final.
  const punto = hora.endsWith(".") ? "" : ".";
  return `Podrás volver a postularte el ${parte("weekday")} ${parte("day")} ${articulo} ${hora}${punto}`;
}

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
  /** Paso de la barra: Enviada (0), En revisión (1), Entrevista (2), Resultado (3). */
  paso: 0 | 1 | 2 | 3;
  /** Último mensaje que le escribió la empresa. */
  mensaje: { nota: string; fecha: string } | null;
  logoUrl: string | null;
};

const PASOS_BARRA = ["Enviada", "En revisión", "Entrevista", "Resultado"] as const;

const RESULTADO: Partial<Record<Estado, string>> = {
  contratado: "Contratado",
  descartado: "Terminó",
  retirada: "La retiraste",
};

/** La barra de 4 pasos: lo hecho en azul, el paso actual en naranja y lo que falta en gris. */
export function BarraDePasos({
  paso,
  estado,
  oscuro = false,
}: {
  paso: ResumenPostulacion["paso"];
  estado: Estado;
  oscuro?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <ol className="grid grid-cols-4 gap-1" aria-label="En qué va tu proceso">
        {PASOS_BARRA.map((nombre, i) => {
          const texto = i === 3 ? (RESULTADO[estado] ?? nombre) : nombre;
          return (
            <li key={nombre} className="flex flex-col gap-1.5">
              <span
                aria-hidden="true"
                className={unir(
                  "h-1.5 rounded-full",
                  i === paso
                    ? "bg-orange"
                    : i < paso
                      ? oscuro
                        ? "bg-paper"
                        : "bg-navy"
                      : oscuro
                        ? "bg-navy-700"
                        : "bg-mist",
                )}
              />
              <span
                aria-current={i === paso ? "step" : undefined}
                className={unir(
                  "text-xs",
                  i === paso ? "font-semibold" : "",
                  oscuro
                    ? i <= paso
                      ? "text-paper"
                      : "text-sky-300"
                    : i <= paso
                      ? "text-navy"
                      : "text-ink-muted",
                )}
              >
                {texto}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const horaOFecha = (iso: string) => {
  const d = new Date(iso);
  const hoy = new Date();
  const mismoDia = fecha.format(d) === fecha.format(hoy) && d.getFullYear() === hoy.getFullYear();
  return mismoDia
    ? `Hoy, ${new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" }).format(d)}`
    : fecha.format(d);
};

function IconoGlobo() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    >
      <path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5Z" />
    </svg>
  );
}

/**
 * Una postulación en "Mis postulaciones". Si la empresa le escribió y sigue en proceso, la tarjeta
 * va en azul marino con el mensaje a la vista: es lo que no se le puede pasar (una entrevista).
 */
export function TarjetaPostulacion({
  p,
  nuevo = false,
}: {
  p: ResumenPostulacion;
  nuevo?: boolean;
}) {
  const destacada = p.mensaje !== null && p.paso < 3;
  const lugar = [p.empresaNombre, p.municipio].filter(Boolean).join(" · ");
  if (destacada && p.mensaje) {
    return (
      <Link
        to={`/candidato/postulaciones/${p.id}`}
        className="flex flex-col gap-3.5 rounded-[20px] bg-navy-900 p-4 text-paper"
      >
        <div className="flex min-h-7 items-center justify-between gap-2">
          {nuevo ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-no-cumple py-1 pr-2.5 pl-2 text-[13px] font-semibold text-paper-2">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-paper-2" />
              Mensaje nuevo
            </span>
          ) : (
            <span className="text-[13px] font-semibold text-sky-300">Mensaje de la empresa</span>
          )}
          <span className="text-[13px] text-sky-300">{horaOFecha(p.mensaje.fecha)}</span>
        </div>
        <div className="flex items-center gap-3">
          <LogoEmpresa empresa={p.empresaNombre} logoUrl={p.logoUrl} borde />
          <div className="flex min-w-0 flex-col">
            <h3 className="text-lg leading-tight font-semibold">{p.titulo}</h3>
            <p className="text-sm text-sky-200">{lugar}</p>
          </div>
        </div>
        <div className="flex gap-2.5 rounded-[14px] border border-navy-700 bg-navy-deep px-3.5 py-3">
          <span className="mt-0.5 shrink-0 text-orange">
            <IconoGlobo />
          </span>
          <p className="text-[15px] leading-snug">
            <span className="font-semibold text-orange-200">{ESTADO_PARA_TI[p.estado].texto}</span>
            <br />
            <span className="line-clamp-2 text-sky-200">{p.mensaje.nota}</span>
          </p>
        </div>
        <BarraDePasos paso={p.paso} estado={p.estado} oscuro />
        <span className="flex items-center justify-between border-t border-navy-700 pt-3 font-semibold text-orange">
          Ver mensaje
          <span aria-hidden="true">›</span>
        </span>
      </Link>
    );
  }
  return (
    <Link
      to={`/candidato/postulaciones/${p.id}`}
      className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4 transition-colors hover:border-sky-300"
    >
      <div className="flex items-center gap-3">
        <LogoEmpresa empresa={p.empresaNombre} logoUrl={p.logoUrl} tamano="chico" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="font-semibold text-navy">{p.titulo}</h3>
          <p className="text-sm text-ink-soft">{lugar}</p>
        </div>
        <span className="self-start text-sm text-ink-muted">{fechaCorta(p.actualizadaEn)}</span>
      </div>
      <BarraDePasos paso={p.paso} estado={p.estado} />
      <p className="text-sm text-ink-soft">{ESTADO_PARA_TI[p.estado].texto}</p>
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
