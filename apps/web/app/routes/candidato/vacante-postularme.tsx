import { campoDeRespuesta, esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { Aviso, clasesBoton } from "@inarimex/ui";
import { type FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { data, Form, Link, redirect, useNavigation, useSubmit } from "react-router";
import { calcularProgreso } from "../../../server/dominios/candidato";
import { verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { LoQueRecibe, PreguntaSiNo } from "../../features/postulaciones/Revision";
import { SEGUNDOS_DE_VIDEO } from "../../features/postulaciones/video";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { subirVideo } from "../../features/video/subirVideo";
import type { Route } from "./+types/vacante-postularme";
import {
  buscarVacantesDelCandidato,
  empresasDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  postulacionesDelCandidato,
} from "./acceso.server";
import { CON_CAMARA, enviarPostulacion, errorAlPostular } from "./postular.server";

// RF-33 · Revisión antes de postularse: las preguntas de la empresa (RN-15), el video si lo pide
// (RF-35) y lo que va a recibir. Las vacantes que no piden nada de eso no pasan por aquí.

const Grabadora = lazy(() => import("../../features/postulaciones/Grabadora"));

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `Postularme: ${loaderData?.titulo ?? "vacante"} · InariMex` }];
}

/** La cámara y el micrófono solo se permiten aquí, y solo si la vacante pide video. */
export function headers(args: Route.HeadersArgs) {
  const encabezados = encabezadosPrivados(args);
  const permisos = args.loaderHeaders.get("Permissions-Policy");
  if (permisos) encabezados.set("Permissions-Policy", permisos);
  return encabezados;
}

/** También tras un error: si la vacante o sus preguntas cambiaron, se ve al momento. */
export const shouldRevalidate = () => true;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
  const { cv, vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
  const v = vacantes.find((x) => x.id === params.id);
  const servicio = postulacionesDelCandidato(env, acceso);
  const tuya = v && (await servicio.deVacante(v.id));
  const vuelveDesde = tuya && (await servicio.vuelveDesde(tuya));
  const preguntas = v ? await servicio.preguntas(v.id) : [];
  // El detalle ya explica cada caso: cerrada, ya postulado, la espera, el CV a medias o sin video.
  const puede =
    v &&
    (preguntas.length > 0 || v.pideVideo) &&
    (!v.pideVideo || servicio.hayVideo) &&
    calcularProgreso(cv).completo &&
    (!tuya || (vuelveDesde && Date.parse(vuelveDesde) <= Date.now()));
  if (!puede) {
    throw redirect(`/candidato/vacantes/${params.id}`, { headers: acceso.encabezados });
  }
  if (v.pideVideo) acceso.encabezados.set("Permissions-Policy", CON_CAMARA);
  const empresa = await empresasDelCandidato(env, acceso).deVacante(v.id);
  return data(
    {
      id: v.id,
      titulo: v.titulo,
      empresaNombre: empresa?.nombre ?? v.empresaNombre,
      cuentaGeneral: empresa?.cuentaGeneral ?? null,
      preguntas,
      pideVideo: v.pideVideo,
      preguntaVideo: v.preguntaVideo,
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

const MUY_SEGUIDO =
  "Vas muy rápido y esta postulación no se envió. Espera un minuto y vuelve a tocar el botón.";

const FALTA_VIDEO = "Graba tu video para enviar tu postulación.";
const NO_SE_PIERDE =
  "Tu postulación no se envió; al volver a tocar el botón se manda este mismo video.";

export default function Postularme({ loaderData, actionData }: Route.ComponentProps) {
  const { id, titulo, empresaNombre, cuentaGeneral, preguntas, pideVideo } = loaderData;
  const enviar = useSubmit();
  const enviando = useNavigation().state === "submitting";
  const campos = actionData && "campos" in actionData ? actionData.campos : undefined;
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const rechazo = actionData && "rechazo" in actionData ? actionData.rechazo : undefined;

  const video = useRef<Blob | null>(null);
  /** El que ya se subió: si el envío falla por otra cosa, no se sube dos veces. */
  const subido = useRef<Blob | null>(null);
  const seccionVideo = useRef<HTMLElement>(null);
  const [subiendo, setSubiendo] = useState<number | null>(null);
  const [avisoVideo, setAvisoVideo] = useState<string | null>(null);
  // La grabadora solo existe en el navegador.
  const [enNavegador, setEnNavegador] = useState(false);
  useEffect(() => setEnNavegador(true), []);
  useEffect(() => {
    if (rechazo !== "falta_video") return;
    subido.current = null;
    setAvisoVideo(FALTA_VIDEO);
  }, [rechazo]);

  async function alEnviar(e: FormEvent<HTMLFormElement>) {
    if (!pideVideo) return;
    e.preventDefault();
    if (subiendo !== null) return;
    const datos = new FormData(e.currentTarget);
    const listo = video.current;
    if (!listo) {
      setAvisoVideo(FALTA_VIDEO);
      seccionVideo.current?.scrollIntoView({ block: "center" });
      return;
    }
    setAvisoVideo(null);
    if (subido.current !== listo) {
      setSubiendo(0);
      const r = await subirVideo({ vacanteId: id, video: listo, alAvanzar: setSubiendo });
      setSubiendo(null);
      if (!r.ok) {
        // Lo grabado se queda en la pantalla: con internet otra vez, solo hay que volver a tocar.
        const sigue = r.motivo === "sin_conexion" ? ` ${NO_SE_PIERDE}` : "";
        setAvisoVideo(`${r.mensaje}${sigue}`);
        return;
      }
      subido.current = listo;
    }
    enviar(datos, { method: "post" });
  }

  const ocupada = enviando || subiendo !== null;
  const aviso =
    campos && Object.keys(campos).length > 0
      ? "Contesta todas las preguntas para enviar tu postulación."
      : rechazo === "muy_seguido"
        ? MUY_SEGUIDO
        : error;
  return (
    <MarcoCandidato>
      <Link to={`/candidato/vacantes/${id}`} className="self-start text-sky-600 hover:underline">
        ← Regresar a la vacante
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl leading-tight font-semibold text-navy">{titulo}</h1>
        <p className="text-ink-soft">{empresaNombre}</p>
      </header>

      <Form method="post" className="flex flex-col gap-6" onSubmit={alEnviar}>
        <input type="hidden" name="revision" value="1" />
        {preguntas.length > 0 && (
          <section className="flex flex-col gap-5" aria-labelledby="preguntas">
            <div>
              <h2 id="preguntas" className="text-lg font-semibold text-navy">
                {preguntas.length === 1
                  ? "La empresa te hace 1 pregunta"
                  : `La empresa te hace ${preguntas.length} preguntas`}
              </h2>
              <p className="text-ink-soft">
                Contesta Sí o No. La empresa va a leer tus respuestas.
              </p>
            </div>
            {preguntas.map((p) => (
              <PreguntaSiNo key={p.id} pregunta={p} error={campos?.[campoDeRespuesta(p.id)]} />
            ))}
          </section>
        )}

        {pideVideo && (
          <section ref={seccionVideo} className="flex flex-col gap-3" aria-labelledby="video">
            <div>
              <h2 id="video" className="text-lg font-semibold text-navy">
                Un video de hasta {SEGUNDOS_DE_VIDEO} segundos
              </h2>
              <p className="text-ink-soft">
                Contesta esta pregunta de la empresa. Puedes repetirlo antes de enviar.
              </p>
            </div>
            <p className="text-lg text-navy">{loaderData.preguntaVideo}</p>
            {enNavegador && (
              <Suspense fallback={<EsperaColita texto="Preparando la cámara…" />}>
                <Grabadora
                  bloqueada={ocupada}
                  alCambiar={(nuevo) => {
                    video.current = nuevo;
                    if (nuevo) setAvisoVideo(null);
                  }}
                />
              </Suspense>
            )}
            {avisoVideo && <Aviso tono="error">{avisoVideo}</Aviso>}
          </section>
        )}

        <LoQueRecibe
          empresaNombre={empresaNombre}
          preguntas={preguntas.length}
          conVideo={pideVideo}
          cuentaGeneral={cuentaGeneral}
        />

        {aviso && <Aviso tono="error">{aviso}</Aviso>}
        <button type="submit" className={clasesBoton("principal", true)} disabled={ocupada}>
          Enviar mi postulación
        </button>
        {subiendo !== null && (
          <EsperaColita texto={`Subiendo tu video… ${subiendo} %. No cierres esta pantalla.`} />
        )}
        {enviando && <EsperaColita texto="Enviando tu postulación…" />}
      </Form>
    </MarcoCandidato>
  );
}
