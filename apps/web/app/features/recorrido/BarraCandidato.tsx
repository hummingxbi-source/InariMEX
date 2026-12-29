import { unir } from "@inarimex/ui";
import { Link } from "react-router";
import { useMensajesSinLeer } from "../postulaciones/sin-leer";
import { IconoCasa, IconoCv, IconoLista, IconoMaletin } from "./iconos";

export type Pestana = "inicio" | "vacantes" | "postulaciones" | "cv";

const PESTANAS = [
  { clave: "inicio", texto: "Inicio", ruta: "/candidato", Icono: IconoCasa },
  { clave: "vacantes", texto: "Vacantes", ruta: "/candidato/vacantes", Icono: IconoMaletin },
  {
    clave: "postulaciones",
    texto: "Postulaciones",
    ruta: "/candidato/postulaciones",
    Icono: IconoLista,
  },
  { clave: "cv", texto: "Mi CV", ruta: "/candidato/cv", Icono: IconoCv },
] as const;

/** Cuántos mensajes sin abrir hay en Postulaciones, para el ojo y para el lector de pantalla. */
function MensajesNuevos({ cuantos, className }: { cuantos: number; className?: string }) {
  if (cuantos === 0) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className={unir(
          "flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-no-cumple px-1 text-[11px] leading-none font-semibold text-paper-2 tabular-nums",
          className,
        )}
      >
        {cuantos}
      </span>
      <span className="sr-only">
        {cuantos === 1 ? ", 1 mensaje nuevo" : `, ${cuantos} mensajes nuevos`}
      </span>
    </>
  );
}

/**
 * Barra de pestañas del candidato en celular y tablet (prospecto
 * docs/pantallas/m1-pwa-candidato.png). Vive abajo, donde llega el pulgar, respetando el área
 * segura del iPhone. En computadora la reemplaza `MenuCandidato`, arriba (D-037). No se muestra
 * dentro del asistente de CV: ahí la persona solo ve el paso y su botón principal.
 */
export function BarraCandidato({ actual }: { actual: Pestana }) {
  const nuevos = useMensajesSinLeer();
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-mist bg-paper-2 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-4">
        {PESTANAS.map(({ clave, texto, ruta, Icono }) => {
          const activa = clave === actual;
          return (
            <li key={clave}>
              <Link
                to={ruta}
                aria-current={activa ? "page" : undefined}
                className={unir(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium",
                  activa ? "text-orange-texto" : "text-ink-muted hover:text-navy",
                )}
              >
                <Icono width={22} height={22} />
                {texto}
                {clave === "postulaciones" && (
                  <MensajesNuevos
                    cuantos={nuevos}
                    className="absolute top-1 left-1/2 ml-1 border-2 border-paper-2"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Las mismas secciones en computadora: un menú con texto, arriba, junto al logo (D-037). */
export function MenuCandidato({
  actual,
  fondo = "claro",
}: {
  actual: Pestana;
  /** "oscuro" sobre la cabecera de noche del Inicio. */
  fondo?: "claro" | "oscuro";
}) {
  const nuevos = useMensajesSinLeer();
  const oscuro = fondo === "oscuro";
  return (
    <nav aria-label="Secciones" className="hidden lg:block print:hidden">
      <ul className="flex items-center gap-8">
        {PESTANAS.map(({ clave, texto, ruta }) => {
          const activa = clave === actual;
          return (
            <li key={clave}>
              <Link
                to={ruta}
                aria-current={activa ? "page" : undefined}
                className="flex min-h-11 min-w-11 items-center justify-center gap-2 font-medium"
              >
                <span
                  className={unir(
                    "border-b-2 py-1 transition-colors",
                    activa ? "border-orange" : "border-transparent hover:border-sky-500",
                    oscuro
                      ? activa
                        ? "text-paper-2"
                        : "text-sky-200"
                      : activa
                        ? "text-navy"
                        : "text-ink-soft",
                  )}
                >
                  {texto}
                </span>
                {clave === "postulaciones" && <MensajesNuevos cuantos={nuevos} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
