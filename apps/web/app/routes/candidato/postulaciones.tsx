import { Aviso, clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso, esFinal, pasoDelProceso } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { aResumenInvitacion, TarjetaInvitacion } from "../../features/postulaciones/Invitaciones";
import { TarjetaPostulacion } from "../../features/postulaciones/Postulaciones";
import { useMensajesNuevos } from "../../features/postulaciones/vistos";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { urlDeLogo } from "../../features/vacantes/Marca";
import type { Route } from "./+types/postulaciones";
import {
  busquedaDelCandidato,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  invitacionesDelCandidato,
  postulacionesDelCandidato,
} from "./acceso.server";

// RF-36 · Mis postulaciones: arriba, las invitaciones sin contestar (RF-116); luego las que siguen en proceso arriba (primero las que tienen un mensaje
// de la empresa) y las que terminaron abajo.

export function meta() {
  return [{ title: "Mis postulaciones · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const [cv, todas, invitaciones] = await Promise.all([
    cvDelCandidato(request, env, acceso),
    postulacionesDelCandidato(env, acceso).conMensajes(),
    invitacionesDelCandidato(env, acceso).vigentes(),
  ]);
  // Las vacantes abiertas dan el logo de cada empresa; una cerrada sale con sus iniciales.
  const abiertas = await busquedaDelCandidato(env, acceso).porId(
    todas.filter((p) => p.vacanteAbierta).map((p) => p.vacanteId),
  );
  const resumen = todas.map((p) => ({
    id: p.id,
    estado: p.estado,
    titulo: p.titulo,
    empresaNombre: p.empresaNombre,
    municipio: p.municipio,
    sueldoMin: p.sueldoMin,
    sueldoMax: p.sueldoMax,
    turno: p.turno,
    actualizadaEn: p.actualizadaEn,
    paso: pasoDelProceso(p.estado),
    mensaje: p.mensaje,
    logoUrl: urlDeLogo(p.vacanteId, abiertas.get(p.vacanteId)?.empresaTieneLogo ?? false),
  }));
  return data(
    {
      invitaciones: invitaciones.map(aResumenInvitacion),
      // Qué pasó al tocar "No me interesa".
      invitacion: new URL(request.url).searchParams.get("invitacion"),
      enProceso: resumen.filter((p) => !esFinal(p.estado)),
      terminadas: resumen.filter((p) => esFinal(p.estado)),
      cvCompleto: calcularProgreso(cv).completo,
    },
    { headers: acceso.encabezados },
  );
}

export default function Postulaciones({ loaderData }: Route.ComponentProps) {
  const { invitaciones, invitacion, enProceso, terminadas, cvCompleto } = loaderData;
  const nuevos = useMensajesNuevos(
    [...enProceso, ...terminadas].flatMap((p) =>
      p.mensaje ? [{ postulacionId: p.id, fecha: p.mensaje.fecha }] : [],
    ),
  );
  const ninguna = enProceso.length === 0 && terminadas.length === 0;
  return (
    <MarcoCandidato pestana="postulaciones">
      <header className="flex flex-col gap-0.5">
        <h1 className="text-2xl font-semibold text-navy">Mis postulaciones</h1>
        {enProceso.length > 0 && (
          <p className="text-ink-soft">
            {enProceso.length === 1 ? "1 en proceso" : `${enProceso.length} en proceso`} · lo más
            reciente arriba
          </p>
        )}
      </header>

      {invitacion === "rechazada" && (
        <ZorroDice>
          Listo. La empresa solo verá que no aceptaste. Si cambias de opinión, puedes postularte
          mientras la vacante siga abierta.
        </ZorroDice>
      )}
      {invitacion === "error" && (
        <Aviso tono="error">No pude guardar tu respuesta. Intenta de nuevo en un momento.</Aviso>
      )}

      {invitaciones.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="invitaciones">
          <h2 id="invitaciones" className="font-semibold text-navy">
            Te invitaron ({invitaciones.length})
          </h2>
          <ul className="flex flex-col gap-3">
            {invitaciones.map((i) => (
              <li key={i.id}>
                <TarjetaInvitacion i={i} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {ninguna ? (
        <div className="flex flex-col gap-4">
          <ZorroDice>
            {cvCompleto
              ? "Todavía no te postulas a ninguna vacante. Te enseño las que más te quedan."
              : "Todavía no te postulas a ninguna vacante. Termina tu CV y te postulas en un clic."}
          </ZorroDice>
          <Link
            to={cvCompleto ? "/candidato/vacantes" : "/candidato/cv"}
            className={clasesBoton("principal", true)}
          >
            {cvCompleto ? "Ver vacantes para ti" : "Terminar mi CV"}
          </Link>
        </div>
      ) : (
        <>
          {enProceso.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-semibold text-navy">En proceso ({enProceso.length})</h2>
              <ul className="flex flex-col gap-3">
                {enProceso.map((p) => (
                  <li key={p.id}>
                    <TarjetaPostulacion p={p} nuevo={nuevos.has(p.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {terminadas.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-semibold text-navy">Terminadas ({terminadas.length})</h2>
              <ul className="flex flex-col gap-3">
                {terminadas.map((p) => (
                  <li key={p.id}>
                    <TarjetaPostulacion p={p} nuevo={nuevos.has(p.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </MarcoCandidato>
  );
}
