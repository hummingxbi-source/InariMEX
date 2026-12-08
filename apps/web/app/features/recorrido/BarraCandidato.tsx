import { unir } from "@inarimex/ui";
import { Link } from "react-router";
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

/**
 * Barra de pestañas del candidato (prospecto docs/pantallas/m1-pwa-candidato.png). Vive abajo,
 * respetando el área segura del iPhone. No se muestra dentro del asistente de CV: ahí la
 * persona solo ve el paso y su botón principal.
 */
export function BarraCandidato({ actual }: { actual: Pestana }) {
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-mist bg-paper-2 pb-[env(safe-area-inset-bottom)] print:hidden"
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
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium",
                  activa ? "text-orange-texto" : "text-ink-muted hover:text-navy",
                )}
              >
                <Icono width={22} height={22} />
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
