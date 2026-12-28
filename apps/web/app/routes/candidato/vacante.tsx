import { esquemaFiltrosVacantes, esquemaIdVacante } from "@inarimex/esquemas";
import { clasesBoton, IconoListo, Tarjeta, unir } from "@inarimex/ui";
import { useEffect } from "react";
import { data, Form, Link, useNavigation } from "react-router";
import { calcularProgreso, type ResultadoPostular } from "../../../server/dominios/candidato";
import { verificarOrigen } from "../../../server/nucleo";
import { FichaVacante } from "../../features/busqueda/FichaVacante";
import { recibePropinas, renglonesDeVacante } from "../../features/busqueda/ficha";
import { anotarVista } from "../../features/busqueda/vista";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { aResumenInvitacion, NoMeInteresa } from "../../features/postulaciones/Invitaciones";
import { EstadoChip, textoDeEspera } from "../../features/postulaciones/Postulaciones";
import { SEGUNDOS_DE_VIDEO } from "../../features/postulaciones/video";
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
import type { Route } from "./+types/vacante";
import {
  alAbrirVacante,
  buscarVacantesDelCandidato,
  empresasDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  guardadasDelCandidato,
  invitacionesDelCandidato,
  postulacionesDelCandidato,
} from "./acceso.server";
import { enviarPostulacion, errorAlPostular } from "./postular.server";

// RF-32 · Detalle de una vacante con "Por qué va contigo" y todo lo que publicó la empresa (D-135),
// y RF-33 · Postularme en un clic. Quien se retiró puede volver a los 2 días (RN-17, D-130).
// Con preguntas o video de la empresa (RN-15, RN-16) el botón lleva a la revisión, en /postularme
// (D-138). Donde todavía no se reciben videos, el zorro explica que falta poco (D-140).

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
  const invitacion = v && !tuya && (await invitacionesDelCandidato(env, acceso).deVacante(v.id));
  // En pausa, cerrada o vencida: se explica en vez de mostrar un error.
  if (!v) {
    const enPausa =
      esquemaIdVacante.safeParse(params.id).success &&
      (await alAbrirVacante(env, acceso).enPausa(params.id));
    return data(
      {
        id: params.id,
        vacante: null,
        enPausa,
        coincidencia: null,
        postulacion,
        invitacion: null,
        cvCompleto: true,
      },
      { status: 404, headers: acceso.encabezados },
    );
  }
  const empresa = await empresasDelCandidato(env, acceso).deVacante(v.id);
  const preguntas = (await servicio.preguntas(v.id)).length;
  return data(
    {
      vacante: {
        titulo: v.titulo,
        // El color y las iniciales salen de la organización, para que sean los mismos que en las listas.
        marca: v.empresaNombre,
        empresaNombre: empresa?.nombre ?? v.empresaNombre,
        verificada: empresa?.verificada ?? false,
        domicilioVerificado: empresa?.domicilioVerificado ?? false,
        cuentaGeneral: empresa?.cuentaGeneral ?? null,
        renglones: renglonesDeVacante(v, empresa?.domicilio ?? v.direccion),
        honorarios: v.contrato === "honorarios",
        propinas: recibePropinas(v),
        sueldoCorto: sueldoCorto(v.sueldoMin, v.sueldoMax),
        logoUrl: urlDeLogo(v.id, v.empresaTieneLogo),
        descripcion: v.descripcion,
        habilidades: v.habilidades,
        pideVideo: v.pideVideo,
      },
      coincidencia: v.coincidencia,
      postulacion,
      invitacion: invitacion ? aResumenInvitacion(invitacion) : null,
      preguntas,
      hayVideo: servicio.hayVideo,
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
    return await enviarPostulacion(request, env, acceso, params.id);
  } catch (error) {
    return errorAlPostular(error, encabezados);
  }
}

const RECHAZO: Record<
  Exclude<ResultadoPostular["tipo"], "enviada" | "espera" | "faltan_respuestas"> | "muy_seguido",
  string
> = {
  cv_incompleto: "Antes de postularte, termina tu CV. Te falta poco.",
  pide_video:
    "Esta vacante pide un video corto. Muy pronto vas a poder grabarlo aquí mismo y postularte.",
  falta_video: "Falta tu video. Toca Postularme para grabarlo.",
  no_disponible: "Esta vacante ya no recibe postulaciones. Te muestro otras que te quedan.",
  ya_postulado: "Ya te habías postulado a esta vacante.",
  muy_seguido:
    "Vas muy rápido y esta postulación no se envió. Espera un minuto y vuelve a tocar el botón.",
};

/** Lo que hay que preparar antes de postularse (RN-15, RN-16). */
function loQuePide(preguntas: number, video: boolean): string {
  const partes = [
    preguntas === 1 && "te hace 1 pregunta de Sí o No",
    preguntas > 1 && `te hace ${preguntas} preguntas de Sí o No`,
    video && `te pide un video de hasta ${SEGUNDOS_DE_VIDEO} segundos`,
  ].filter(Boolean);
  return `La empresa ${partes.join(" y ")}.`;
}

/** El bloque de abajo: postularse, o qué falta para poder hacerlo. Un solo botón principal. */
function Postularme({
  vacanteId,
  postulacion,
  cvCompleto,
  pideVideo,
  hayVideo,
  preguntas,
  rechazo,
  esperaAlEnviar,
  cuentaGeneral,
}: {
  vacanteId: string;
  postulacion: {
    id: string;
    estado: Parameters<typeof EstadoChip>[0]["estado"];
    espera: string | null;
  } | null;
  cvCompleto: boolean;
  pideVideo: boolean;
  hayVideo: boolean;
  /** Cuántas hace la empresa antes de postularse (RN-15). */
  preguntas: number;
  rechazo: keyof typeof RECHAZO | "espera" | null;
  esperaAlEnviar: string | null;
  cuentaGeneral: string | null;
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
  if ((pideVideo && !hayVideo) || rechazo === "pide_video") {
    return <ZorroDice>{RECHAZO.pide_video}</ZorroDice>;
  }
  if (preguntas > 0 || pideVideo) {
    return (
      <div className="flex flex-col gap-3">
        <Link
          to={`/candidato/vacantes/${vacanteId}/postularme`}
          // La cámara solo se permite si esa pantalla se carga completa (Permissions-Policy).
          reloadDocument={pideVideo}
          className={clasesBoton("principal", true)}
        >
          {retirada ? "Volver a postularme" : "Postularme"}
        </Link>
        <p className="text-center text-sm text-ink-muted">
          {loQuePide(preguntas, pideVideo)} Antes de enviar, ves lo que va a recibir.
        </p>
      </div>
    );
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
      {cuentaGeneral && (
        <p className="text-center text-sm text-ink-soft">
          Esta vacante es de {cuentaGeneral}. Quien administra la cuenta general puede ver tu
          postulación.
        </p>
      )}
    </Form>
  );
}

export default function Vacante({ loaderData, actionData }: Route.ComponentProps) {
  const { vacante: v, coincidencia, postulacion, invitacion, cvCompleto } = loaderData;
  const rechazo = actionData && "rechazo" in actionData ? actionData.rechazo : null;
  const esperaAlEnviar = actionData && "espera" in actionData ? actionData.espera : null;
  // Una vez por persona: la base no cuenta dos (D-136).
  const vista = v ? loaderData.id : null;
  useEffect(() => {
    if (vista) anotarVista(vista);
  }, [vista]);
  if (!v) {
    return (
      <MarcoCandidato pestana="vacantes">
        {loaderData.enPausa && (
          <h1 className="text-2xl font-semibold text-navy">No disponible por ahora</h1>
        )}
        <ZorroDice>
          {loaderData.enPausa
            ? "Esta vacante está en pausa. Si vuelve a abrir, la encuentras en este mismo lugar."
            : "Esta vacante ya no está disponible: la cerraron o ya venció."}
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
          claseMarca(v.marca),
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
          <LogoEmpresa empresa={v.marca} logoUrl={v.logoUrl} tamano="chico" borde />
          <p className="flex min-w-0 flex-col leading-snug">
            <Link
              to={`/candidato/vacantes/${loaderData.id}/empresa`}
              className="font-medium break-words underline-offset-4 hover:underline"
            >
              {v.empresaNombre}
            </Link>
            {v.verificada && (
              <span className="flex items-center gap-1 text-sm">
                <IconoListo tamano={16} className="shrink-0" />
                Empresa verificada
              </span>
            )}
          </p>
        </div>
        <h1 className="text-[1.9rem] leading-[1.1] font-semibold tracking-tight">{v.titulo}</h1>
        <div className="flex flex-col gap-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">
              {v.sueldoCorto}
            </span>
            <span className="opacity-90">al mes{v.propinas && " + propinas"}</span>
          </p>
          <p className="text-sm opacity-90">Antes de impuestos</p>
        </div>
      </header>

      {invitacion && (
        <section className="flex flex-col gap-1 rounded-tarjeta bg-orange-200 p-4 text-navy">
          <h2 className="font-semibold">{invitacion.empresaNombre} te invita a postularte</h2>
          <p className="text-sm">
            {invitacion.vence}. Postularte no comparte tu celular ni tu correo.
          </p>
        </section>
      )}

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

      <FichaVacante renglones={v.renglones} honorarios={v.honorarios} />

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

      <section className="flex flex-col gap-1">
        <h2 className="font-semibold text-navy">
          {v.verificada ? "Empresa verificada" : "La empresa"}
        </h2>
        {v.verificada && (
          <p className="text-ink-soft">
            {v.domicilioVerificado
              ? `Revisamos los datos fiscales de ${v.marca} y el domicilio de esta vacante.`
              : `Revisamos los datos fiscales de ${v.marca}.`}
          </p>
        )}
        <Link
          to={`/candidato/vacantes/${loaderData.id}/empresa`}
          className="inline-flex min-h-11 items-center self-start font-semibold text-sky-600 hover:underline"
        >
          Ver la empresa y sus vacantes
        </Link>
      </section>

      <Postularme
        vacanteId={loaderData.id}
        postulacion={postulacion}
        preguntas={loaderData.preguntas}
        hayVideo={loaderData.hayVideo}
        cvCompleto={cvCompleto}
        pideVideo={v.pideVideo}
        rechazo={rechazo}
        esperaAlEnviar={esperaAlEnviar}
        cuentaGeneral={v.cuentaGeneral}
      />
      {invitacion && (
        <div className="self-center">
          <NoMeInteresa id={invitacion.id} titulo={v.titulo} />
        </div>
      )}

      <Link
        to={`/reportar/vacante/${loaderData.id}`}
        className="inline-flex min-h-11 items-center self-center text-sm text-ink-soft underline underline-offset-4 hover:text-navy"
      >
        Reportar vacante
      </Link>
    </MarcoCandidato>
  );
}
