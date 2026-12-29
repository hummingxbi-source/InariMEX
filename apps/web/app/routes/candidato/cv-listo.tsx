import { clasesBoton } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { aDatosPlantilla, calcularProgreso } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { VistaPreviaCv } from "../../features/cv/VistaPreviaCv";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { Zorro } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-listo";
import {
  busquedaDelCandidato,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
} from "./acceso.server";

// "¡Tu CV está listo!" (RF-10 + RF-91): se llega al guardar el paso 5 con el CV completo.
// Es EL momento de festejo del recorrido (regla del pico y el final): el zorro brinca y mueve la
// colita, sin sonido. En los pasos anteriores solo guía. Después del festejo, un solo botón
// principal (ver tus vacantes) y la invitación a instalar como segunda opción.

export function meta(_: Route.MetaArgs) {
  return [{ title: "¡Tu CV está listo! · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const { encabezados } = acceso;
  const cv = await cvDelCandidato(request, env, acceso);
  const progreso = calcularProgreso(cv);
  // Si todavía falta algo, no hay nada que festejar: al paso que falta.
  if (!progreso.completo)
    throw redirect(`/candidato/cv/${progreso.siguiente}`, { headers: encabezados });
  const resumen = await busquedaDelCandidato(env, acceso).resumen();
  return data(
    {
      primerNombre: cv.nombre?.split(" ")[0] ?? null,
      /** Vacantes reales de su sector y cuántas le quedan muy bien (85 % o más, como el inicio). */
      vacantes: resumen.deTuSector,
      muyBien: resumen.muyBien,
      diseno: cv.diseno,
      plantilla: aDatosPlantilla(cv, cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null),
    },
    { headers: encabezados },
  );
}

export default function CvListo({ loaderData }: Route.ComponentProps) {
  const { primerNombre, diseno, plantilla, vacantes, muyBien } = loaderData;
  const detalle =
    muyBien > 0
      ? `Ya encontré ${muyBien} ${muyBien === 1 ? "vacante que te queda" : "vacantes que te quedan"} muy bien. Te postulas en un clic.`
      : vacantes > 0
        ? `Ya puedes postularte en un clic a ${vacantes} ${vacantes === 1 ? "vacante" : "vacantes"} de tu sector.`
        : "Ya puedes postularte en un clic. Cuando salga una vacante de tu sector cerca de ti, te aviso por correo.";
  return (
    <MarcoCandidato amplio>
      {/* Computadora: festejo y botones a la izquierda, tu CV a la derecha. Celular: uno bajo otro. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-x-16">
        <div className="flex flex-col gap-6 lg:sticky lg:top-8">
          <section className="flex flex-col items-center gap-5 pt-4 text-center">
            <div className="relative flex h-44 w-full items-end justify-center">
              <div
                className="festejo-chispas pointer-events-none absolute inset-0"
                aria-hidden="true"
              >
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <Zorro className="festejo-zorro w-36" moverCola />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="festejo-texto text-3xl font-semibold text-navy">
                {primerNombre ? `¡Lo lograste, ${primerNombre}!` : "¡Lo lograste!"}
              </h1>
              <p className="festejo-texto text-lg text-navy">Tu CV está completo.</p>
              <p className="festejo-detalle text-ink-soft">{detalle}</p>
            </div>
          </section>

          <div className="festejo-detalle flex flex-col gap-2">
            <Link to="/candidato" className={`${clasesBoton("principal", true)} boton-toque`}>
              {vacantes > 0 ? "Ver mis vacantes" : "Ir a mi inicio"}
            </Link>
            <Link to="/candidato/cv" className={clasesBoton("texto")}>
              Ver o editar mi CV
            </Link>
          </div>

          <InvitacionInstalar />
        </div>

        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="titulo-asi-se-ve">
          <h2 id="titulo-asi-se-ve" className="text-lg font-semibold text-navy">
            Así se ve tu CV
          </h2>
          <VistaPreviaCv datos={plantilla} diseno={diseno} />
        </section>
      </div>
    </MarcoCandidato>
  );
}
