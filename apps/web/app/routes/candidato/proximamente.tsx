import { clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { Zorro } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/proximamente";
import { cvDelCandidato, encabezadosPrivados, entrarComoCandidato } from "./acceso.server";

// Pestañas que llegan después del 11 de diciembre: "Vacantes" (RF-30, cuando B publique la tabla
// de vacantes) y "Postulaciones" (RF-36, enero). Estado vacío con el zorro (REQUERIMIENTOS 9.4).

const SECCIONES = {
  vacantes: {
    titulo: "Vacantes para ti",
    texto:
      "Muy pronto verás aquí las vacantes de tu sector, ordenadas por qué tan bien van contigo.",
  },
  postulaciones: {
    titulo: "Mis postulaciones",
    texto: "Aquí vas a ver cada vacante a la que te postules y en qué va tu proceso.",
  },
} as const;

type Seccion = keyof typeof SECCIONES;

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData ? SECCIONES[loaderData.seccion].titulo : "InariMex"} · InariMex` },
  ];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const seccion: Seccion = new URL(request.url).pathname.endsWith("/postulaciones")
    ? "postulaciones"
    : "vacantes";
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data({ seccion, cvCompleto: calcularProgreso(cv).completo }, { headers: encabezados });
}

export default function Proximamente({ loaderData }: Route.ComponentProps) {
  const { seccion, cvCompleto } = loaderData;
  const { titulo, texto } = SECCIONES[seccion];
  return (
    <MarcoCandidato pestana={seccion}>
      <section className="flex flex-col items-center gap-4 py-8 text-center">
        <Zorro className="w-24" />
        <h1 className="text-2xl font-semibold text-navy">{titulo}</h1>
        <p className="max-w-sm text-ink-soft">{texto}</p>
        {!cvCompleto && (
          <>
            <p className="max-w-sm text-ink-soft">
              Mientras, deja tu CV listo para postularte en un clic.
            </p>
            <Link to="/candidato/cv" className={clasesBoton("principal")}>
              Terminar mi CV
            </Link>
          </>
        )}
      </section>
    </MarcoCandidato>
  );
}
