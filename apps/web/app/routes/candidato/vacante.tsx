import { esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { clasesBoton, Tarjeta, unir } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso, type ResultadoPostular } from "../../../server/dominios/candidato";
import { crearLimite, DemasiadasPeticiones, verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_GRADO, NOMBRE_TURNO } from "../../features/cv/textos";
import { EstadoChip, textoDeEspera } from "../../features/postulaciones/Postulaciones";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { BotonGuardar } from "../../features/vacantes/Guardar";
import {
  claseMarca,
  FondoMarca,
  LogoEmpresa,
  sueldoCorto,
  urlDeLogo,
} from "../../features/vacantes/Marca";
import { enQueCoincides, PorQueVaContigo } from "../../features/vacantes/ParaTi";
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

// RF-32 · Detalle de una vacante con "Por qué va contigo", y RF-33 · Postularme en un clic. Quien
// se retiró puede volver a los 2 días (RN-17, D-130).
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
  const servicio = postulacionesDelCandidato(env, acceso);
  const tuya = await servicio.deVacante(params.id);
  const vuelveDesde = tuya && (await servicio.vuelveDesde(tuya));
  const postulacion = tuya
    ? {
        id: tuya.id,
        estado: tuya.estado,
        // RN-17: mientras no pasen los 2 días, cuándo puede volver.
        espera:
          vuelveDesde && Date.parse(vuelveDesde) > Date.now() ? textoDeEspera(vuelveDesde) : null,
      }
    : null;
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
        sueldoCorto: sueldoCorto(v.sueldoMin, v.sueldoMax),
        logoUrl: urlDeLogo(v.id, v.empresaTieneLogo),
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
    // Un freno contra programas automáticos, no un tope de postulaciones (ADR-016, D-090).
    await crearLimite(env.LIMITE_POSTULAR, "postular")(acceso.usuario.id);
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
    return data(
      {
        rechazo: resultado.tipo,
        espera: resultado.tipo === "espera" ? textoDeEspera(resultado.desde) : null,
      },
      { status: 409, headers: encabezados },
    );
  } catch (error) {
    if (error instanceof DemasiadasPeticiones && encabezados) {
      encabezados.set("Retry-After", String(error.reintentarEnSegundos));
      return data(
        { rechazo: "muy_seguido" as const, espera: null },
        { status: error.estado, headers: encabezados },
      );
    }
    return errorConEncabezados(error, encabezados);
  }
}

const RECHAZO: Record<
  Exclude<ResultadoPostular["tipo"], "enviada" | "espera"> | "muy_seguido",
  string
> = {
  cv_incompleto: "Antes de postularte, termina tu CV. Te falta poco.",
  pide_video:
    "Esta vacante pide un video corto. Muy pronto vas a poder grabarlo aquí mismo y postularte.",
  no_disponible: "Esta vacante ya no recibe postulaciones. Te muestro otras que te quedan.",
  ya_postulado: "Ya te habías postulado a esta vacante.",
  muy_seguido:
    "Vas muy rápido y esta postulación no se envió. Espera un minuto y vuelve a tocar el botón.",
};

/** El bloque de abajo: postularse, o qué falta para poder hacerlo. Un solo botón principal. */
function Postularme({
  postulacion,
  cvCompleto,
  pideVideo,
  rechazo,
  esperaAlEnviar,
}: {
  postulacion: {
    id: string;
    estado: Parameters<typeof EstadoChip>[0]["estado"];
    espera: string | null;
  } | null;
  cvCompleto: boolean;
  pideVideo: boolean;
  rechazo: keyof typeof RECHAZO | "espera" | null;
  esperaAlEnviar: string | null;
}) {
  const enviando = useNavigation().state === "submitting";
  const retirada = postulacion?.estado === "retirada";
  const espera = postulacion?.espera ?? esperaAlEnviar;
  if (postulacion && (!retirada || espera)) {
    return (
      <Tarjeta className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-navy">
            {retirada ? "Retiraste tu postulación" : "Ya te postulaste"}
          </h2>
          {!retirada && <EstadoChip estado={postulacion.estado} />}
        </div>
        {espera && <p className="text-ink-soft">{espera}</p>}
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
      {rechazo && <ZorroDice>{rechazo === "espera" ? espera : RECHAZO[rechazo]}</ZorroDice>}
      <button type="submit" className={clasesBoton("principal", true)} disabled={enviando}>
        {retirada ? "Volver a postularme" : "Postularme"}
      </button>
      {enviando && <EsperaColita texto="Enviando tu postulación…" />}
      <p className="text-center text-sm text-ink-muted">
        {retirada
          ? "Es una postulación nueva: la empresa verá tu CV y empiezas desde el principio."
          : "La empresa verá tu CV. En Postulaciones ves en qué va tu proceso."}
      </p>
    </Form>
  );
}

/** Un renglón de la ficha: la etiqueta a la izquierda y el dato a la derecha. */
function Renglon({
  etiqueta,
  valor,
  detalle,
}: {
  etiqueta: string;
  valor: string | null;
  detalle?: string | null;
}) {
  if (!valor) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-mist py-3.5">
      <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{etiqueta}</dt>
      <dd className="text-right">
        <span className="text-[17px] font-semibold text-navy">{valor}</span>
        {detalle && <span className="block text-sm text-ink-soft">{detalle}</span>}
      </dd>
    </div>
  );
}

export default function Vacante({ loaderData, actionData }: Route.ComponentProps) {
  const { vacante: v, coincidencia, postulacion, cvCompleto } = loaderData;
  const rechazo = actionData && "rechazo" in actionData ? actionData.rechazo : null;
  const esperaAlEnviar = actionData && "espera" in actionData ? actionData.espera : null;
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
  const noCumple = coincidencia?.razones.find((r) => r.cumple === "no");
  return (
    <MarcoCandidato pestana="vacantes">
      <header
        className={unir(
          "relative isolate -mx-4 -mt-6 flex flex-col gap-3 overflow-hidden px-5 pt-3 pb-6 sm:-mt-10 sm:rounded-b-[24px]",
          claseMarca(v.empresaNombre),
        )}
      >
        <FondoMarca logoUrl={v.logoUrl} />
        <div className="flex items-center justify-between">
          <Link
            to="/candidato/vacantes"
            aria-label="Regresar a las vacantes"
            className="-ml-2 flex size-11 items-center justify-center rounded-full text-2xl hover:bg-navy-900/20"
          >
            ‹
          </Link>
          <BotonGuardar
            vacanteId={loaderData.id}
            guardada={loaderData.guardada}
            titulo={v.titulo}
            claro
          />
        </div>
        <div className="flex items-center gap-2.5">
          <LogoEmpresa empresa={v.empresaNombre} logoUrl={v.logoUrl} tamano="chico" borde />
          <span className="font-medium">{v.empresaNombre}</span>
        </div>
        <h1 className="text-[1.9rem] leading-[1.1] font-semibold tracking-tight">{v.titulo}</h1>
        <p className="flex items-baseline gap-2">
          <span className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">
            {v.sueldoCorto}
          </span>
          <span className="opacity-90">al mes</span>
        </p>
      </header>

      {coincidencia ? (
        <details className="rounded-[16px] bg-navy-900 text-paper [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer items-center gap-3 px-4 py-3">
            <span className="text-[1.6rem] font-semibold text-orange tabular-nums">
              {coincidencia.porcentaje}%
            </span>
            <span className="text-sm leading-snug text-sky-200">
              Coincides en{" "}
              <span className="font-semibold text-paper">
                {enQueCoincides(coincidencia.razones) ?? "sector"}
              </span>
              .{noCumple ? ` ${noCumple.texto}` : ""}
            </span>
          </summary>
          <div className="border-t border-navy-700 px-4 py-3 [&_li]:text-paper">
            <PorQueVaContigo razones={coincidencia.razones} />
          </div>
        </details>
      ) : (
        <ZorroDice>
          Esta vacante es de otro sector, así que no te digo qué tanto te queda. Si te interesa,
          cambia tu sector en Mi CV.
        </ZorroDice>
      )}

      <dl className="-mt-2 flex flex-col">
        <Renglon etiqueta="Turno" valor={v.turno} detalle={v.horario} />
        <Renglon etiqueta="Lugar" valor={v.municipio} detalle={v.direccion} />
        <Renglon
          etiqueta="Contrato"
          valor={v.contrato}
          detalle={v.prestaciones.length > 0 ? v.prestaciones.join(", ") : null}
        />
        <Renglon
          etiqueta="Piden"
          valor={v.escolaridad ?? v.experiencia}
          detalle={v.escolaridad ? v.experiencia : null}
        />
        {v.plazas > 1 && <Renglon etiqueta="Plazas" valor={String(v.plazas)} />}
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
          <p className="text-ink-soft">{v.habilidades.join(" · ")}</p>
        </section>
      )}

      <Postularme
        postulacion={postulacion}
        cvCompleto={cvCompleto}
        pideVideo={v.pideVideo}
        rechazo={rechazo}
        esperaAlEnviar={esperaAlEnviar}
      />

      <Link
        to={`/reportar/vacante/${loaderData.id}`}
        className="inline-flex min-h-11 items-center self-center text-sm text-ink-soft underline underline-offset-4 hover:text-navy"
      >
        Reportar vacante
      </Link>
    </MarcoCandidato>
  );
}
