import { esquemaEncuesta, esquemaEncuestaFinal } from "@inarimex/esquemas";
import { Aviso, clasesBoton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PreguntasDeEntrevista, QUIEN_LA_VE } from "../../features/postulaciones/Encuesta";
import { cuandoEs } from "../../features/postulaciones/entrevista-textos";
import { PreguntaDeOpciones, SI_O_NO } from "../../features/postulaciones/PreguntaDeOpciones";
import { EsperaColita } from "../../features/recorrido/Esperas";
import type { Route } from "./+types/postulacion-encuesta";
import {
  encabezadosPrivados,
  encuestaDelCandidato,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";

// RF-101 · La encuesta después de la entrevista: seis preguntas un día después y una más a los 15 días.
// La base decide si toca (D-193). Sin nada por contestar, regresa a la postulación.

const idValido = z.uuid();

export function meta({ loaderData }: Route.MetaArgs) {
  const final = loaderData?.encuesta.cual === "respuesta";
  return [{ title: `${final ? "Una pregunta más" : "¿Cómo te fue en tu entrevista?"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const [encuesta] = idValido.safeParse(params.id).success
    ? await encuestaDelCandidato(env, acceso).pendientes(params.id)
    : [];
  if (!encuesta) {
    throw redirect(`/candidato/postulaciones/${params.id}`, { headers: acceso.encabezados });
  }
  return data(
    {
      encuesta: {
        cual: encuesta.cual,
        titulo: encuesta.titulo,
        empresaNombre: encuesta.empresaNombre,
        iniciaEn: encuesta.iniciaEn,
      },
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
    if (!idValido.safeParse(params.id).success) throw new NoEncontrado();
    const repo = encuestaDelCandidato(env, acceso);
    const formulario = datosDeFormulario(await request.formData());
    const resultado =
      formulario.cual === "respuesta"
        ? await repo.contestarSiRespondieron(
            params.id,
            validar(esquemaEncuestaFinal, formulario).leRespondieron,
          )
        : await repo.contestar(params.id, validar(esquemaEncuesta, formulario));
    // "no_disponible": ya la contestó en otro lado o se cerró. No hay nada más que hacer aquí.
    const como = {
      guardado: "?encuesta=gracias",
      avisado: "?encuesta=revision",
      no_disponible: "",
    };
    return redirect(`/candidato/postulaciones/${params.id}${como[resultado]}`, {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Encuesta({ loaderData, actionData, params }: Route.ComponentProps) {
  const { cual, titulo, empresaNombre, iniciaEn } = loaderData.encuesta;
  const enviando = useNavigation().state === "submitting";
  const campos = actionData && "campos" in actionData ? actionData.campos : undefined;
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  return (
    <MarcoCandidato pestana="postulaciones">
      <Link
        to={`/candidato/postulaciones/${params.id}`}
        className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline"
      >
        ← Mi postulación
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl leading-tight font-semibold text-navy">
          {cual === "entrevista" ? "¿Cómo te fue en tu entrevista?" : "Una pregunta más"}
        </h1>
        <p className="text-ink-soft">
          {titulo} · {empresaNombre}
        </p>
        <p className="text-sm text-ink-soft">{cuandoEs(iniciaEn)}</p>
      </header>
      <p className="rounded-tarjeta bg-sky-100 p-4 text-navy">
        {QUIEN_LA_VE}
        {cual === "entrevista" && " Si algo estuvo mal, lo revisamos."}
      </p>

      <Form method="post" className="flex flex-col gap-6">
        <input type="hidden" name="cual" value={cual} />
        {cual === "entrevista" ? (
          <PreguntasDeEntrevista errores={campos} />
        ) : (
          <PreguntaDeOpciones
            nombre="leRespondieron"
            texto="¿Te dieron una respuesta?"
            opciones={SI_O_NO}
            error={campos?.leRespondieron}
          />
        )}
        {error && (
          <Aviso tono="error">
            {campos && Object.keys(campos).length > 0
              ? "Falta contestar algo. Revisa lo que está marcado."
              : error}
          </Aviso>
        )}
        <button type="submit" className={clasesBoton("principal", true)} disabled={enviando}>
          Enviar
        </button>
        {enviando && <EsperaColita texto="Guardando lo que nos contaste…" />}
      </Form>
    </MarcoCandidato>
  );
}
