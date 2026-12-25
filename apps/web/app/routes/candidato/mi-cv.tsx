import { clasesBoton, IconoListo, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { aDatosPlantilla, calcularProgreso } from "../../../server/dominios/candidato";
import { BarraAvance } from "../../features/cv/BarraAvance";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_DISENO, PASOS } from "../../features/cv/textos";
import { VistaPreviaCv } from "../../features/cv/VistaPreviaCv";
import type { Route } from "./+types/mi-cv";
import { cvDelCandidato, encabezadosPrivados, entrarComoCandidato } from "./acceso.server";

// Pestaña "Mi CV": cómo se ve el CV y desde dónde se edita cada parte.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data(
    {
      progreso: calcularProgreso(cv),
      diseno: cv.diseno,
      visible: cv.visible,
      plantilla: aDatosPlantilla(cv, cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null),
    },
    { headers: encabezados },
  );
}

export default function MiCv({ loaderData }: Route.ComponentProps) {
  const { progreso, diseno, visible, plantilla } = loaderData;
  const siguiente = PASOS.find((p) => p.clave === progreso.siguiente) ?? PASOS[0];

  return (
    <MarcoCandidato pestana="cv">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Mi CV</h1>
        <p className="text-ink-soft">
          Diseño {NOMBRE_DISENO[diseno].titulo}.{" "}
          {visible
            ? "Las empresas te pueden encontrar."
            : "Solo lo ven las empresas a las que te postulas."}
        </p>
      </header>

      {!progreso.completo && (
        <Link
          to={siguiente?.ruta ?? "/candidato/cv/datos"}
          className={clasesBoton("principal", true)}
        >
          Terminar mi CV ({progreso.porcentaje}%)
        </Link>
      )}

      <VistaPreviaCv datos={plantilla} diseno={diseno} />

      <Tarjeta className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-navy">Editar</h2>
          <BarraAvance porcentaje={progreso.porcentaje} pasosHechos={progreso.pasos} />
        </div>
        <ol className="flex flex-col gap-1">
          {PASOS.map((paso) => (
            <li key={paso.clave}>
              <Link
                to={paso.ruta}
                className="flex min-h-11 items-center justify-between gap-3 rounded-campo px-2 hover:bg-sky-100"
              >
                <span className="text-navy">{paso.titulo}</span>
                {progreso.pasos[paso.clave] ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy py-0.5 pr-2.5 pl-1.5 text-sm font-semibold text-paper-2">
                    <IconoListo tamano={16} className="text-orange" />
                    Listo
                  </span>
                ) : (
                  <span className="rounded-full border border-orange px-2.5 py-0.5 text-sm font-semibold text-orange-texto">
                    Falta
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ol>
      </Tarjeta>

      {/* D-084. Cuando /cuenta esté en main, este enlace pasa a "Mi cuenta". */}
      <Link
        to="/cuenta/borrar"
        className="inline-flex min-h-11 items-center self-center text-sm text-ink-soft underline underline-offset-4 hover:text-navy"
      >
        Borrar mi cuenta
      </Link>
    </MarcoCandidato>
  );
}
