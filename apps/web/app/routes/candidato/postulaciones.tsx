import { clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso, esFinal } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { TarjetaPostulacion } from "../../features/postulaciones/Postulaciones";
import { ZorroDice } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/postulaciones";
import {
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  postulacionesDelCandidato,
} from "./acceso.server";

// RF-36 · Mis postulaciones: las que siguen en proceso arriba y las que terminaron abajo.

export function meta() {
  return [{ title: "Mis postulaciones · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, acceso);
  const todas = await postulacionesDelCandidato(env, acceso).listar();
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
  }));
  return data(
    {
      enProceso: resumen.filter((p) => !esFinal(p.estado)),
      terminadas: resumen.filter((p) => esFinal(p.estado)),
      cvCompleto: calcularProgreso(cv).completo,
    },
    { headers: acceso.encabezados },
  );
}

export default function Postulaciones({ loaderData }: Route.ComponentProps) {
  const { enProceso, terminadas, cvCompleto } = loaderData;
  const ninguna = enProceso.length === 0 && terminadas.length === 0;
  return (
    <MarcoCandidato pestana="postulaciones">
      <h1 className="text-2xl font-semibold text-navy">Mis postulaciones</h1>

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
                    <TarjetaPostulacion p={p} />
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
                    <TarjetaPostulacion p={p} />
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
