import { clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { TarjetaParaTi } from "../../features/vacantes/ParaTi";
import type { Route } from "./+types/vacantes";
import { encabezadosPrivados, entrarComoCandidato, vacantesParaTi } from "./acceso.server";

// RF-30 · Vacantes para ti: las de tu sector, ordenadas por coincidencia (RF-34).
// PENDIENTE: buscar y filtrar (RF-31) y desplazamiento infinito; hoy hay pocas vacantes.

export function meta() {
  return [{ title: "Vacantes para ti · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const { cv, vacantes } = await vacantesParaTi(request, env, acceso);
  return data(
    {
      sinSector: cv.sector === null,
      completo: calcularProgreso(cv).completo,
      vacantes: vacantes.map((v) => ({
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
    },
    { headers: acceso.encabezados },
  );
}

export default function Vacantes({ loaderData }: Route.ComponentProps) {
  const { sinSector, completo, vacantes } = loaderData;
  return (
    <MarcoCandidato pestana="vacantes">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy">Vacantes para ti</h1>
        {vacantes.length > 0 && <p className="text-ink-soft">Primero las que más te quedan.</p>}
      </header>

      {sinSector ? (
        <div className="flex flex-col gap-4">
          <ZorroDice>
            Dime en qué sector quieres trabajar y te muestro las vacantes que te quedan.
          </ZorroDice>
          <Link to="/candidato/cv/datos" className={clasesBoton("principal", true)}>
            Completar mis datos
          </Link>
        </div>
      ) : vacantes.length === 0 ? (
        <ZorroDice>
          Por ahora no hay vacantes de tu sector. En cuanto salga una que te quede, te aviso por
          correo.
        </ZorroDice>
      ) : (
        <>
          {!completo && (
            <ZorroDice>Termina tu CV y te muestro mejor qué tanto te queda cada vacante.</ZorroDice>
          )}
          <ul className="flex flex-col gap-3">
            {vacantes.map((v) => (
              <li key={v.id}>
                <TarjetaParaTi v={v} />
              </li>
            ))}
          </ul>
        </>
      )}
    </MarcoCandidato>
  );
}
