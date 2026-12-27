import { esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { urlDeLogo } from "../../features/vacantes/Marca";
import { TarjetaParaTi } from "../../features/vacantes/ParaTi";
import type { Route } from "./+types/guardadas";
import {
  buscarVacantesDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  guardadasDelCandidato,
} from "./acceso.server";

// RF-37 · Guardadas: las vacantes con corazón, de la más reciente a la más vieja. Las que ya
// cerraron o están en pausa no se pueden leer (política de B), así que solo se cuentan.

export function meta() {
  return [{ title: "Guardadas · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const ids = await guardadasDelCandidato(env, acceso).ids();
  const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
  const { vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
  const porId = new Map(vacantes.map((v) => [v.id, v]));
  const abiertas = ids.flatMap((id) => {
    const v = porId.get(id);
    return v
      ? [
          {
            id: v.id,
            titulo: v.titulo,
            empresaNombre: v.empresaNombre,
            municipio: v.municipio,
            sueldoMin: v.sueldoMin,
            sueldoMax: v.sueldoMax,
            turno: v.turno,
            logoUrl: urlDeLogo(v.id, v.empresaTieneLogo),
            porcentaje: v.coincidencia?.porcentaje ?? null,
            otroSector: v.coincidencia === null,
          },
        ]
      : [];
  });
  return data(
    { vacantes: abiertas, cerradas: ids.length - abiertas.length },
    { headers: acceso.encabezados },
  );
}

export default function Guardadas({ loaderData }: Route.ComponentProps) {
  const { vacantes, cerradas } = loaderData;
  return (
    <MarcoCandidato pestana="vacantes" amplio>
      <Link to="/candidato/vacantes" className="self-start text-sky-600 hover:underline">
        ← Vacantes para ti
      </Link>
      <h1 className="text-2xl font-semibold text-navy">Guardadas</h1>

      {vacantes.length === 0 ? (
        <div className="flex flex-col gap-4">
          <ZorroDice>
            {cerradas > 0
              ? "Las vacantes que guardaste cerraron o están en pausa. Toca el corazón en otras para tenerlas aquí."
              : "Todavía no guardas ninguna. Toca el corazón en una vacante y la tienes aquí."}
          </ZorroDice>
          <Link to="/candidato/vacantes" className={clasesBoton("principal", true)}>
            Ver vacantes para ti
          </Link>
        </div>
      ) : (
        <>
          <ul className="grid gap-3 lg:grid-cols-2">
            {vacantes.map((v) => (
              <li key={v.id}>
                <TarjetaParaTi v={v} guardada />
              </li>
            ))}
          </ul>
          {cerradas > 0 && (
            <p className="text-sm text-ink-muted">
              {cerradas === 1
                ? "1 vacante que guardaste cerró o está en pausa."
                : `${cerradas} vacantes que guardaste cerraron o están en pausa.`}
            </p>
          )}
        </>
      )}
    </MarcoCandidato>
  );
}
