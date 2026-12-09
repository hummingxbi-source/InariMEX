import { clasesBoton, IconoListo, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso } from "../../../server/dominios/candidato";
import { BarraAvance } from "../../features/cv/BarraAvance";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PASOS } from "../../features/cv/textos";
import { CarruselBienvenida } from "../../features/recorrido/CarruselBienvenida";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { TarjetaParaTi } from "../../features/vacantes/ParaTi";
import type { Route } from "./+types/inicio";
import { encabezadosPrivados, entrarComoCandidato, vacantesParaTi } from "./acceso.server";

// Inicio del candidato (Parte A).
// - Primera vez (CV en 0%): carrusel de bienvenida con el zorro; al final, "Empezar mi CV".
// - Después: avance del CV y, cuando B publique la tabla de vacantes, las vacantes para ti (RF-30).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi inicio · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const { cv, vacantes } = await vacantesParaTi(request, env, acceso);
  return data(
    {
      nombre: cv.nombre,
      progreso: calcularProgreso(cv),
      visible: cv.visible,
      // Las 3 que más te quedan (RF-30); la lista completa está en la pestaña Vacantes.
      paraTi: vacantes.slice(0, 3).map((v) => ({
        id: v.id,
        titulo: v.titulo,
        empresaNombre: v.empresaNombre,
        municipio: v.municipio,
        sueldoMin: v.sueldoMin,
        sueldoMax: v.sueldoMax,
        turno: v.turno,
        publicadaEn: v.publicadaEn,
        porcentaje: v.coincidencia.porcentaje,
      })),
      totalParaTi: vacantes.length,
    },
    { headers: acceso.encabezados },
  );
}

export default function InicioCandidato({ loaderData }: Route.ComponentProps) {
  const { nombre, progreso, paraTi, totalParaTi } = loaderData;
  const primerNombre = nombre?.split(" ")[0];
  const siguiente = PASOS.find((p) => p.clave === progreso.siguiente) ?? PASOS[0];

  if (progreso.porcentaje === 0) {
    return (
      <MarcoCandidato pestana="inicio">
        <CarruselBienvenida primerNombre={primerNombre} />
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
          Muy pronto te mostraré aquí las vacantes de tu sector y tu zona. Te aviso por correo.
        </ZorroDice>
      ) : (
        <Tarjeta className="flex flex-col gap-5 border-navy bg-navy-900">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold tracking-wide text-orange uppercase">
              Tu CV · {progreso.porcentaje}%
            </p>
            <h2 className="text-xl font-semibold text-paper">
              Te falta: {siguiente?.titulo.toLowerCase()}
            </h2>
            <p className="text-paper">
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
          <BarraAvance porcentaje={progreso.porcentaje} pasosHechos={progreso.pasos} />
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
            );
          })}
        </ol>
      </Tarjeta>

      {paraTi.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-navy">Vacantes para ti</h2>
          <ul className="flex flex-col gap-3">
            {paraTi.map((v) => (
              <li key={v.id}>
                <TarjetaParaTi v={v} />
              </li>
            ))}
          </ul>
          {totalParaTi > paraTi.length && (
            <Link
              to="/candidato/vacantes"
              className="self-start font-semibold text-sky-600 hover:underline"
            >
              Ver las {totalParaTi} vacantes para ti
            </Link>
          )}
        </section>
      ) : (
        <Tarjeta className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-navy">Vacantes para ti</h2>
          <p className="text-ink-soft">
            Aquí te mostraré las vacantes de tu sector y tu zona. En cuanto salga una, te aviso por
            correo.
          </p>
        </Tarjeta>
      )}

      {/* RF-91: siempre disponible aquí mientras no esté instalada, aunque antes dijera "Ahora no". */}
      <InvitacionInstalar modo="siempre" />
    </MarcoCandidato>
  );
}
