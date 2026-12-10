import { esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso, type ResultadoPostular } from "../../../server/dominios/candidato";
import { verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_GRADO, NOMBRE_TURNO } from "../../features/cv/textos";
import { EstadoChip } from "../../features/postulaciones/Postulaciones";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { BotonGuardar } from "../../features/vacantes/Guardar";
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
  errorConEncabezados,
  guardadasDelCandidato,
  postulacionesDelCandidato,
} from "./acceso.server";

// RF-32 · Detalle de una vacante con "Por qué va contigo", y RF-33 · Postularme en un clic.
// PENDIENTE: preguntas de descarte (RN-15, esperan a B) y video (RN-16, espera a C). Mientras, una
// vacante que pide video no deja postularse (el zorro lo explica).

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData?.vacante?.titulo ?? "Vacante"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  // Se busca en los tres sectores: una vacante de otro sector se puede abrir desde la búsqueda.
  const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
  const { cv, vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
  const v = vacantes.find((x) => x.id === params.id);
  const tuya = await postulacionesDelCandidato(env, acceso).deVacante(params.id);
  const postulacion = tuya ? { id: tuya.id, estado: tuya.estado } : null;
  const guardada = (await guardadasDelCandidato(env, acceso).ids()).includes(params.id);
  // Ya cerró o venció: se explica en vez de mostrar un error.
  if (!v)
    return data(
      { vacante: null, coincidencia: null, postulacion, cvCompleto: true },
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
        pideVideo: v.pideVideo,
      },
      coincidencia: v.coincidencia,
      postulacion,
      guardada,
      id: v.id,
      cvCompleto: calcularProgreso(cv).completo,
    },
    { headers: acceso.encabezados },
  );
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
    const { cv, vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
    const v = vacantes.find((x) => x.id === params.id);
    const resultado: ResultadoPostular = v
      ? await postulacionesDelCandidato(env, acceso).postular(cv, v)
      : { tipo: "no_disponible" };
    if (resultado.tipo === "enviada") {
      return redirect(`/candidato/postulaciones/${resultado.id}?nueva=1`, {
        headers: encabezados,
      });
    }
    return data({ rechazo: resultado.tipo }, { status: 409, headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const RECHAZO: Record<Exclude<ResultadoPostular["tipo"], "enviada">, string> = {
  cv_incompleto: "Antes de postularte, termina tu CV. Te falta poco.",
  pide_video:
    "Esta vacante pide un video corto. Muy pronto vas a poder grabarlo aquí mismo y postularte.",
  no_disponible: "Esta vacante ya no recibe postulaciones. Te muestro otras que te quedan.",
  ya_postulado: "Ya te habías postulado a esta vacante.",
};

/** El bloque de abajo: postularse, o qué falta para poder hacerlo. Un solo botón principal. */
function Postularme({
  postulacion,
  cvCompleto,
  pideVideo,
  rechazo,
}: {
  postulacion: { id: string; estado: Parameters<typeof EstadoChip>[0]["estado"] } | null;
  cvCompleto: boolean;
  pideVideo: boolean;
  rechazo: keyof typeof RECHAZO | null;
}) {
  const enviando = useNavigation().state === "submitting";
  if (postulacion) {
    return (
      <Tarjeta className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-navy">Ya te postulaste</h2>
          <EstadoChip estado={postulacion.estado} />
        </div>
        <Link
          to={`/candidato/postulaciones/${postulacion.id}`}
          className={clasesBoton("principal", true)}
        >
          Ver mi postulación
        </Link>
      </Tarjeta>
    );
  }
  if (!cvCompleto || rechazo === "cv_incompleto") {
    return (
      <div className="flex flex-col gap-4">
        <ZorroDice>Para postularte en un clic, primero termina tu CV. Te falta poco.</ZorroDice>
        <Link to="/candidato/cv" className={clasesBoton("principal", true)}>
          Terminar mi CV
        </Link>
      </div>
    );
  }
  if (pideVideo || rechazo === "pide_video") {
    return <ZorroDice>{RECHAZO.pide_video}</ZorroDice>;
  }
  return (
    <Form method="post" className="flex flex-col gap-3">
      {rechazo && <ZorroDice>{RECHAZO[rechazo]}</ZorroDice>}
      <button type="submit" className={clasesBoton("principal", true)} disabled={enviando}>
        Postularme
      </button>
      {enviando && <EsperaColita texto="Enviando tu postulación…" />}
      <p className="text-center text-sm text-ink-muted">
        La empresa verá tu CV. En Postulaciones ves en qué va tu proceso.
      </p>
    </Form>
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

export default function Vacante({ loaderData, actionData }: Route.ComponentProps) {
  const { vacante: v, coincidencia, postulacion, cvCompleto } = loaderData;
  const rechazo = actionData && "rechazo" in actionData ? actionData.rechazo : null;
  if (!v) {
    return (
      <MarcoCandidato pestana="vacantes">
        <ZorroDice>
          Esta vacante ya no está disponible: la cerraron o ya venció.
          {postulacion ? " Tu postulación sigue guardada." : " Te muestro otras que te quedan."}
        </ZorroDice>
        <Link
          to={postulacion ? `/candidato/postulaciones/${postulacion.id}` : "/candidato/vacantes"}
          className="self-start font-semibold text-sky-600 hover:underline"
        >
          {postulacion ? "Ver mi postulación" : "Ver vacantes para ti"}
        </Link>
      </MarcoCandidato>
    );
  }
  return (
    <MarcoCandidato pestana="vacantes">
      <Link to="/candidato/vacantes" className="self-start text-sky-600 hover:underline">
        ← Vacantes para ti
      </Link>
      <header className="relative flex flex-col gap-2 pr-12">
        {coincidencia && <InsigniaCoincidencia porcentaje={coincidencia.porcentaje} />}
        <h1 className="text-2xl font-semibold text-navy">{v.titulo}</h1>
        <BotonGuardar
          vacanteId={loaderData.id}
          guardada={loaderData.guardada}
          titulo={v.titulo}
          className="absolute top-0 right-0"
        />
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

      <Postularme
        postulacion={postulacion}
        cvCompleto={cvCompleto}
        pideVideo={v.pideVideo}
        rechazo={rechazo}
      />
    </MarcoCandidato>
  );
}
