import { campoDeRespuesta, esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { Aviso, clasesBoton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso } from "../../../server/dominios/candidato";
import { verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { LoQueRecibe, PreguntaSiNo } from "../../features/postulaciones/Revision";
import { EsperaColita } from "../../features/recorrido/Esperas";
import type { Route } from "./+types/vacante-postularme";
import {
  buscarVacantesDelCandidato,
  empresasDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  postulacionesDelCandidato,
} from "./acceso.server";
import { enviarPostulacion, errorAlPostular } from "./postular.server";

// RF-33 · Revisión antes de postularse: las preguntas de la empresa (RN-15) y lo que va a recibir.
// Solo existe para las vacantes que preguntan algo; en las demás, postularse es un botón.

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `Postularme: ${loaderData?.titulo ?? "vacante"} · InariMex` }];
}

export const headers = encabezadosPrivados;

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
  // El detalle ya explica cada caso: cerrada, ya postulado, la espera, el CV a medias o el video.
  const puede =
    v &&
    preguntas.length > 0 &&
    !v.pideVideo &&
    calcularProgreso(cv).completo &&
    (!tuya || (vuelveDesde && Date.parse(vuelveDesde) <= Date.now()));
  if (!puede) {
    throw redirect(`/candidato/vacantes/${params.id}`, { headers: acceso.encabezados });
  }
  const empresa = await empresasDelCandidato(env, acceso).deVacante(v.id);
  return data(
    {
      id: v.id,
      titulo: v.titulo,
      empresaNombre: empresa?.nombre ?? v.empresaNombre,
      cuentaGeneral: empresa?.cuentaGeneral ?? null,
      preguntas,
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

export default function Postularme({ loaderData, actionData }: Route.ComponentProps) {
  const { id, titulo, empresaNombre, cuentaGeneral, preguntas } = loaderData;
  const enviando = useNavigation().state === "submitting";
  const campos = actionData && "campos" in actionData ? actionData.campos : undefined;
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const muySeguido = actionData && "rechazo" in actionData && actionData.rechazo === "muy_seguido";
  return (
    <MarcoCandidato>
      <Link to={`/candidato/vacantes/${id}`} className="self-start text-sky-600 hover:underline">
        ← Regresar a la vacante
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl leading-tight font-semibold text-navy">{titulo}</h1>
        <p className="text-ink-soft">{empresaNombre}</p>
      </header>

      <Form method="post" className="flex flex-col gap-6">
        <input type="hidden" name="revision" value="1" />
        <section className="flex flex-col gap-5" aria-labelledby="preguntas">
          <div>
            <h2 id="preguntas" className="text-lg font-semibold text-navy">
              {preguntas.length === 1
                ? "La empresa te hace 1 pregunta"
                : `La empresa te hace ${preguntas.length} preguntas`}
            </h2>
            <p className="text-ink-soft">Contesta Sí o No. La empresa va a leer tus respuestas.</p>
          </div>
          {preguntas.map((p) => (
            <PreguntaSiNo key={p.id} pregunta={p} error={campos?.[campoDeRespuesta(p.id)]} />
          ))}
        </section>

        <LoQueRecibe
          empresaNombre={empresaNombre}
          preguntas={preguntas.length}
          cuentaGeneral={cuentaGeneral}
        />

        {(error || muySeguido) && (
          <Aviso tono="error">
            {campos && Object.keys(campos).length > 0
              ? "Contesta todas las preguntas para enviar tu postulación."
              : muySeguido
                ? "Vas muy rápido y esta postulación no se envió. Espera un minuto y vuelve a tocar el botón."
                : error}
          </Aviso>
        )}
        <button type="submit" className={clasesBoton("principal", true)} disabled={enviando}>
          Enviar mi postulación
        </button>
        {enviando && <EsperaColita texto="Enviando tu postulación…" />}
      </Form>
    </MarcoCandidato>
  );
}
