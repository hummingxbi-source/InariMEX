import { esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_GRADO, NOMBRE_TURNO } from "../../features/cv/textos";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { InsigniaCoincidencia, PorQueVaContigo } from "../../features/vacantes/ParaTi";
import {
  NOMBRE_CONTRATO,
  NOMBRE_EXPERIENCIA,
  NOMBRE_PRESTACION,
  rangoDeSueldo,
} from "../../features/vacantes/textos";
import type { Route } from "./+types/vacante";
import {
  buscarVacantesDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
} from "./acceso.server";

// RF-32 · Detalle de una vacante con "Por qué va contigo".
// PENDIENTE: "Postularme en un clic" (RF-33) llega cuando C publique la tabla `postulaciones`.

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData?.vacante?.titulo ?? "Vacante"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  // Se busca en los tres sectores: una vacante de otro sector se puede abrir desde la búsqueda.
  const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
  const { vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
  const v = vacantes.find((x) => x.id === params.id);
  // Ya cerró o venció: se explica en vez de mostrar un error.
  if (!v)
    return data(
      { vacante: null, coincidencia: null },
      { status: 404, headers: acceso.encabezados },
    );
  return data(
    {
      vacante: {
        titulo: v.titulo,
        empresaNombre: v.empresaNombre,
        municipio: v.municipio,
        direccion: v.direccion,
        sueldo: rangoDeSueldo(v.sueldoMin, v.sueldoMax),
        turno: v.turno ? NOMBRE_TURNO[v.turno] : null,
        horario: v.horario,
        contrato: v.contrato ? NOMBRE_CONTRATO[v.contrato] : null,
        prestaciones: v.prestaciones.map((p) => NOMBRE_PRESTACION[p]),
        descripcion: v.descripcion,
        experiencia: NOMBRE_EXPERIENCIA[v.experienciaMinMeses] ?? null,
        escolaridad: v.escolaridadMin ? NOMBRE_GRADO[v.escolaridadMin] : null,
        habilidades: v.habilidades,
        plazas: v.plazas,
      },
      coincidencia: v.coincidencia,
    },
    { headers: acceso.encabezados },
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-ink-muted">{etiqueta}</dt>
      <dd className="font-medium text-navy">{valor}</dd>
    </div>
  );
}

export default function Vacante({ loaderData }: Route.ComponentProps) {
  const { vacante: v, coincidencia } = loaderData;
  if (!v) {
    return (
      <MarcoCandidato pestana="vacantes">
        <ZorroDice>
          Esta vacante ya no está disponible: la cerraron o ya venció. Te muestro otras que te
          quedan.
        </ZorroDice>
        <Link
          to="/candidato/vacantes"
          className="self-start font-semibold text-sky-600 hover:underline"
        >
          Ver vacantes para ti
        </Link>
      </MarcoCandidato>
    );
  }
  return (
    <MarcoCandidato pestana="vacantes">
      <Link to="/candidato/vacantes" className="self-start text-sky-600 hover:underline">
        ← Vacantes para ti
      </Link>
      <header className="flex flex-col gap-2">
        {coincidencia && <InsigniaCoincidencia porcentaje={coincidencia.porcentaje} />}
        <h1 className="text-2xl font-semibold text-navy">{v.titulo}</h1>
        <p className="text-ink-soft">
          {[v.empresaNombre, v.direccion, v.municipio].filter(Boolean).join(" · ")}
        </p>
      </header>

      {coincidencia ? (
        <Tarjeta className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-navy">Por qué va contigo</h2>
          <PorQueVaContigo razones={coincidencia.razones} />
        </Tarjeta>
      ) : (
        <ZorroDice>
          Esta vacante es de otro sector, así que no te digo qué tanto te queda. Si te interesa,
          cambia tu sector en Mi CV.
        </ZorroDice>
      )}

      <Tarjeta className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Dato etiqueta="Sueldo" valor={v.sueldo} />
          </div>
          <Dato etiqueta="Turno" valor={v.turno} />
          <Dato etiqueta="Contrato" valor={v.contrato} />
          <div className="col-span-2">
            <Dato etiqueta="Horario" valor={v.horario} />
          </div>
          <Dato etiqueta="Experiencia" valor={v.experiencia} />
          <Dato etiqueta="Escolaridad" valor={v.escolaridad} />
        </dl>
        {v.descripcion && (
          <section className="flex flex-col gap-1">
            <h2 className="font-semibold text-navy">Qué harás</h2>
            <p className="whitespace-pre-line text-ink-soft">{v.descripcion}</p>
          </section>
        )}
        {v.habilidades.length > 0 && (
          <section className="flex flex-col gap-1">
            <h2 className="font-semibold text-navy">Habilidades que piden</h2>
            <p className="text-ink-soft">{v.habilidades.join(", ")}</p>
          </section>
        )}
        {v.prestaciones.length > 0 && (
          <section className="flex flex-col gap-1">
            <h2 className="font-semibold text-navy">Prestaciones</h2>
            <p className="text-ink-soft">{v.prestaciones.join(", ")}</p>
          </section>
        )}
      </Tarjeta>

      <ZorroDice>Muy pronto vas a poder postularte aquí mismo con un clic. Te aviso.</ZorroDice>
    </MarcoCandidato>
  );
}
