import { clasesBoton, IconoListo, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { BarraAvance } from "../../features/cv/BarraAvance";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PASOS } from "../../features/cv/textos";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { Zorro, ZorroDice } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/inicio";
import { encabezadosPrivados, entrarComoCandidato } from "./acceso.server";

// Inicio del candidato (Parte A).
// - Primera vez (CV en 0%): bienvenida guiada por el zorro, con un solo botón: "Empezar mi CV".
// - Después: avance del CV y, cuando B publique la tabla de vacantes, las vacantes para ti (RF-30).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi inicio · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await servicioDeCv(sesion, env).obtener(usuario.id);
  return data(
    { nombre: cv.nombre, progreso: calcularProgreso(cv), visible: cv.visible },
    { headers: encabezados },
  );
}

const QUE_SIGUE = [
  { titulo: "Arma tu CV", texto: "5 pasos cortos, unos 5 minutos. Se guarda solo." },
  { titulo: "Te mostramos vacantes", texto: "De tu sector y cerca de donde vives." },
  { titulo: "Te postulas en un clic", texto: "Con tu CV listo, sin volver a llenar nada." },
] as const;

function Bienvenida({ primerNombre }: { primerNombre: string | undefined }) {
  return (
    <>
      <section className="flex flex-col items-center gap-4 rounded-tarjeta bg-navy-900 px-6 pt-8 pb-6 text-center">
        <Zorro className="w-28" />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-paper sm:text-3xl">
            {primerNombre ? `¡Hola, ${primerNombre}! Qué gusto verte` : "¡Hola! Qué gusto verte"}
          </h1>
          <p className="text-sky-200">
            Soy tu guía en InariMex. Te acompaño paso a paso hasta tu siguiente trabajo.
          </p>
        </div>
      </section>

      <ol className="flex flex-col gap-3">
        {QUE_SIGUE.map((paso, i) => (
          <li key={paso.titulo}>
            <Tarjeta className="flex items-start gap-4 p-4 sm:p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-orange-100 font-semibold text-orange-texto tabular-nums">
                {i + 1}
              </span>
              <span className="flex flex-col">
                <span className="font-semibold text-navy">{paso.titulo}</span>
                <span className="text-ink-soft">{paso.texto}</span>
              </span>
            </Tarjeta>
          </li>
        ))}
      </ol>

      <Link to="/candidato/cv/datos" className={clasesBoton("principal", true)}>
        Empezar mi CV
      </Link>
    </>
  );
}

export default function InicioCandidato({ loaderData }: Route.ComponentProps) {
  const { nombre, progreso } = loaderData;
  const primerNombre = nombre?.split(" ")[0];
  const siguiente = PASOS.find((p) => p.clave === progreso.siguiente) ?? PASOS[0];

  if (progreso.porcentaje === 0) {
    return (
      <MarcoCandidato pestana="inicio">
        <Bienvenida primerNombre={primerNombre} />
      </MarcoCandidato>
    );
  }

  return (
    <MarcoCandidato pestana="inicio">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {primerNombre ? `Hola, ${primerNombre}` : "Hola"}
        </h1>
        <p className="text-ink-soft">
          {progreso.completo
            ? "Tu CV está listo. Ya puedes postularte en un clic."
            : "Termina tu CV para postularte en un clic."}
        </p>
      </header>

      {progreso.completo ? (
        <ZorroDice>
          Muy pronto te mostraré aquí las vacantes de tu sector y tu zona. Te avisamos por correo.
        </ZorroDice>
      ) : (
        <Tarjeta className="flex flex-col gap-5 border-navy bg-navy-900">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium tracking-wide text-sky-200 uppercase">
              Tu CV · {progreso.porcentaje}%
            </p>
            <h2 className="text-xl font-semibold text-paper">
              Te falta: {siguiente?.titulo.toLowerCase()}
            </h2>
            <p className="text-sky-200">
              Con el CV completo te postulas en un clic, sin volver a llenar nada.
            </p>
          </div>
          <Link
            to={siguiente?.ruta ?? "/candidato/cv/datos"}
            className={clasesBoton("principal", true)}
          >
            Continuar mi CV
          </Link>
        </Tarjeta>
      )}

      <Tarjeta className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-navy">Tu CV</h2>
          <BarraAvance porcentaje={progreso.porcentaje} />
        </div>
        <ol className="flex flex-col gap-1">
          {PASOS.map((paso) => {
            const hecho = progreso.pasos[paso.clave];
            return (
              <li key={paso.clave}>
                <Link
                  to={paso.ruta}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-campo px-2 hover:bg-sky-100"
                >
                  <span className="text-navy">{paso.titulo}</span>
                  {hecho ? (
                    <span className="inline-flex items-center gap-1 text-sm text-cumple">
                      <IconoListo tamano={16} />
                      Listo
                    </span>
                  ) : (
                    <span className="text-sm text-ink-muted">Falta</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </Tarjeta>

      {!progreso.completo && (
        <Tarjeta className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-navy">Vacantes para ti</h2>
          <p className="text-ink-soft">
            Muy pronto verás aquí las vacantes de tu sector y tu zona. Te avisamos por correo.
          </p>
        </Tarjeta>
      )}

      {/* RF-91: siempre disponible aquí mientras no esté instalada, aunque antes dijera "Ahora no". */}
      <InvitacionInstalar modo="siempre" />
    </MarcoCandidato>
  );
}
