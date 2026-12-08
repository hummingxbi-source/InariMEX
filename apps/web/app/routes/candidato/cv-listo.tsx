import { clasesBoton } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { aDatosPlantilla, calcularProgreso } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { VistaPreviaCv } from "../../features/cv/VistaPreviaCv";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { Zorro } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-listo";
import { cvDelCandidato, encabezadosPrivados, entrarComoCandidato } from "./acceso.server";

// "¡Tu CV está listo!" (RF-10 + RF-91): se llega al guardar el paso 5 con el CV completo.
// Es el logro después del cual se invita a instalar la app.

export function meta(_: Route.MetaArgs) {
  return [{ title: "¡Tu CV está listo! · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  const progreso = calcularProgreso(cv);
  // Si todavía falta algo, no hay nada que festejar: al paso que falta.
  if (!progreso.completo)
    throw redirect(`/candidato/cv/${progreso.siguiente}`, { headers: encabezados });
  return data(
    {
      primerNombre: cv.nombre?.split(" ")[0] ?? null,
      diseno: cv.diseno,
      plantilla: aDatosPlantilla(cv, cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null),
    },
    { headers: encabezados },
  );
}

export default function CvListo({ loaderData }: Route.ComponentProps) {
  const { primerNombre, diseno, plantilla } = loaderData;
  return (
    <MarcoCandidato>
      <section className="flex flex-col items-center gap-4 text-center">
        <Zorro className="w-24" />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
            {primerNombre
              ? `¡Listo, ${primerNombre}! Tu CV está completo`
              : "¡Listo! Tu CV está completo"}
          </h1>
          <p className="text-ink-soft">
            Ya puedes postularte en un clic. Cuando haya vacantes de tu sector cerca de ti, te
            avisamos por correo.
          </p>
        </div>
      </section>

      <InvitacionInstalar />

      <div className="flex flex-col gap-2">
        <Link to="/candidato" className={clasesBoton("principal", true)}>
          Ir a mi inicio
        </Link>
        <Link to="/candidato/cv" className={clasesBoton("texto")}>
          Ver o editar mi CV
        </Link>
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="titulo-asi-se-ve">
        <h2 id="titulo-asi-se-ve" className="text-lg font-semibold text-navy">
          Así se ve tu CV
        </h2>
        <VistaPreviaCv datos={plantilla} diseno={diseno} />
      </section>
    </MarcoCandidato>
  );
}
