import { clasesBoton, IconoListo, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { aDatosPlantilla, calcularProgreso } from "../../../server/dominios/candidato";
import { BarraAvance } from "../../features/cv/BarraAvance";
import { BorradorPendiente } from "../../features/cv/BorradorPendiente";
import { DescargarCv } from "../../features/cv/DescargarCv";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { cuantasVieronTuCv } from "../../features/cv/privacidad-textos";
import { NOMBRE_DISENO, PASOS } from "../../features/cv/textos";
import { VistaPreviaCv } from "../../features/cv/VistaPreviaCv";
import type { Route } from "./+types/mi-cv";
import {
  cuentaDelBorrador,
  cvDelCandidato,
  descargaDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  privacidadDelCandidato,
} from "./acceso.server";

// Pestaña "Mi CV": cómo se ve el CV y desde dónde se edita cada parte.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, acceso);
  const progreso = calcularProgreso(cv);
  const [descarga, vieron] = await Promise.all([
    // Con el CV a medias todavía no hay qué descargar.
    progreso.completo ? descargaDelCandidato(env, acceso).estado(cv) : null,
    privacidadDelCandidato(env, acceso).cuantasLoVieron(),
  ]);
  return data(
    {
      cuenta: await cuentaDelBorrador(acceso),
      progreso,
      descarga,
      vieron,
      diseno: cv.diseno,
      visible: cv.visible,
      plantilla: aDatosPlantilla(cv, cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null),
    },
    { headers: acceso.encabezados },
  );
}

export default function MiCv({ loaderData }: Route.ComponentProps) {
  const { progreso, descarga, diseno, visible, vieron, plantilla } = loaderData;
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
        {vieron > 0 && <p className="font-semibold text-navy">{cuantasVieronTuCv(vieron)}</p>}
        <Link
          to="/candidato/cv/privacidad"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Quién ve mi CV
        </Link>
      </header>

      <BorradorPendiente cuenta={loaderData.cuenta} />

      {!progreso.completo && (
        <Link
          to={siguiente?.ruta ?? "/candidato/cv/datos"}
          className={clasesBoton("principal", true)}
        >
          Terminar mi CV ({progreso.porcentaje}%)
        </Link>
      )}

      {descarga && <DescargarCv descarga={descarga} />}

      <VistaPreviaCv datos={plantilla} diseno={diseno} pagada={descarga?.tipo === "lista"} />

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

      <div className="flex justify-center gap-6">
        {[
          { a: "/candidato/cv/compras", texto: "Mis compras" },
          // Contraseña, correos, mis datos y borrar la cuenta (D-119).
          { a: "/cuenta", texto: "Mi cuenta" },
        ].map(({ a, texto }) => (
          <Link
            key={a}
            to={a}
            className="inline-flex min-h-11 items-center text-sm text-ink-soft underline underline-offset-4 hover:text-navy"
          >
            {texto}
          </Link>
        ))}
      </div>
    </MarcoCandidato>
  );
}
