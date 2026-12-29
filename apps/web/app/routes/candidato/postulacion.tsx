import { esquemaEnviarMensaje } from "@inarimex/esquemas";
import { Aviso, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { esquemaRespuestaEntrevista, sePuedeRetirar } from "../../../server/dominios/candidato";
import {
  datosDeFormulario,
  EntradaInvalida,
  NoEncontrado,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_TURNO } from "../../features/cv/textos";
import { AvisoEncuesta, GraciasPorContestar } from "../../features/postulaciones/Encuesta";
import { Entrevistas } from "../../features/postulaciones/Entrevistas";
import { Mensajes } from "../../features/postulaciones/Mensajes";
import {
  ESTADO_PARA_TI,
  EstadoChip,
  LineaDeTiempo,
} from "../../features/postulaciones/Postulaciones";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { LogoEmpresa, urlDeLogo } from "../../features/vacantes/Marca";
import { rangoDeSueldo } from "../../features/vacantes/textos";
import type { Route } from "./+types/postulacion";
import {
  alAbrirVacante,
  encabezadosPrivados,
  encuestaDelCandidato,
  entrarComoCandidato,
  entrevistasDelCandidato,
  errorConEncabezados,
  mensajesDelCandidato,
  postulacionesDelCandidato,
  vacanteDelCandidato,
} from "./acceso.server";

// RF-36 · Una postulación: en qué va, su línea de tiempo y retirarla (RN-17).
// RF-43 · Sus entrevistas: confirmar, pedir otra hora o cancelar. RF-115 · Sus mensajes con la empresa.
// RF-101 · Un día después de la entrevista, la encuesta.

const idValido = z.uuid();

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData?.postulacion?.titulo ?? "Postulación"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const servicio = postulacionesDelCandidato(env, acceso);
  const p = idValido.safeParse(params.id).success
    ? await servicio.detalle(params.id).catch((error) => {
        if (error instanceof NoEncontrado) return null;
        throw error;
      })
    : null;
  // Ajena o inexistente: el mismo aviso, con 404 y sin decir cuál de las dos.
  if (!p)
    return data(
      { nueva: false, contesto: null, postulacion: null },
      { status: 404, headers: acceso.encabezados },
    );
  const [abierta, enPausa, entrevistas, mensajes, encuestas] = await Promise.all([
    p.vacanteAbierta
      ? vacanteDelCandidato(request, env, acceso, p.vacanteId).then((r) => r.vacante)
      : null,
    // Con el proceso vivo, se dice si la vacante está en pausa (D-136).
    !p.vacanteAbierta &&
      sePuedeRetirar(p.estado) &&
      alAbrirVacante(env, acceso).enPausa(p.vacanteId),
    entrevistasDelCandidato(env, acceso).deLaPostulacion(p.id),
    mensajesDelCandidato(env, acceso).abrir(p.id),
    encuestaDelCandidato(env, acceso).pendientes(p.id),
  ]);
  const parametros = new URL(request.url).searchParams;
  const como = parametros.get("encuesta");
  const contesto: "gracias" | "revision" | null =
    como === "gracias" || como === "revision" ? como : null;
  return data(
    {
      nueva: parametros.get("nueva") === "1",
      contesto,
      postulacion: {
        id: p.id,
        vacanteId: p.vacanteId,
        estado: p.estado,
        titulo: p.titulo,
        empresaNombre: p.empresaNombre,
        logoUrl: abierta ? urlDeLogo(abierta.id, abierta.empresaTieneLogo) : null,
        municipio: p.municipio,
        sueldo: rangoDeSueldo(p.sueldoMin, p.sueldoMax),
        turno: p.turno ? NOMBRE_TURNO[p.turno] : null,
        vacanteAbierta: p.vacanteAbierta,
        enPausa,
        sePuedeRetirar: sePuedeRetirar(p.estado),
        tieneVideo: p.tieneVideo,
        historial: p.historial.map((e) => ({
          estado: e.estado,
          nota: e.nota,
          porEmpresa: e.porEmpresa,
          fecha: e.fecha,
        })),
        entrevistas,
        encuesta: encuestas[0]?.cual ?? null,
        mensajes: mensajes.map((m) => ({
          id: m.id,
          mio: m.mio,
          texto: m.texto,
          alertaContacto: m.alertaContacto,
          fecha: m.fecha,
        })),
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
    const formulario = await request.formData();
    const intent = formulario.get("intent");
    if (intent === "entrevista") {
      const respuesta = validar(esquemaRespuestaEntrevista, datosDeFormulario(formulario));
      const r = await entrevistasDelCandidato(env, acceso).responder(respuesta);
      if (r !== "hecho") return data({ entrevista: r }, { status: 409, headers: encabezados });
    } else if (intent === "mensaje") {
      const { texto } = validar(esquemaEnviarMensaje, datosDeFormulario(formulario));
      const r = await mensajesDelCandidato(env, acceso).enviar(params.id, texto);
      if (r === "cerrado")
        return data({ hiloCerrado: true }, { status: 409, headers: encabezados });
    } else if (intent === "retirar") {
      const hecho = await postulacionesDelCandidato(env, acceso).retirar(params.id);
      if (!hecho) return data({ yaNoSePuede: true }, { status: 409, headers: encabezados });
    } else {
      throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
    }
    return redirect(`/candidato/postulaciones/${params.id}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Postulacion({ loaderData, actionData }: Route.ComponentProps) {
  const { nueva, contesto, postulacion: p } = loaderData;
  const navegacion = useNavigation();
  const enviando = navegacion.state !== "idle" && navegacion.formData?.get("intent") === "retirar";
  const yaNoSePuede = Boolean(actionData && "yaNoSePuede" in actionData);
  const avisoEntrevista =
    actionData && "entrevista" in actionData ? (actionData.entrevista ?? null) : null;
  const fallo = actionData && "error" in actionData ? actionData.error : null;
  const errorDelMensaje =
    (actionData && "campos" in actionData && actionData.campos?.texto) || null;
  const hiloCerrado = Boolean(actionData && "hiloCerrado" in actionData);
  // Lo último que la empresa escribió al mover su proceso; los mensajes van abajo, en su hilo.
  const nota = p?.historial.filter((e) => e.porEmpresa && e.nota).at(-1)?.nota;
  if (!p) {
    return (
      <MarcoCandidato pestana="postulaciones">
        <ZorroDice>No encontré esa postulación. Aquí están todas las tuyas.</ZorroDice>
        <Link
          to="/candidato/postulaciones"
          className="inline-flex min-h-11 items-center self-start font-semibold text-sky-600 hover:underline"
        >
          Ver mis postulaciones
        </Link>
      </MarcoCandidato>
    );
  }
  return (
    <MarcoCandidato pestana="postulaciones">
      <Link
        to="/candidato/postulaciones"
        className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline"
      >
        ← Mis postulaciones
      </Link>

      {nueva && (
        <ZorroDice>¡Listo! Ya te postulaste. Aquí vas a ver en qué va tu proceso.</ZorroDice>
      )}

      {contesto && <GraciasPorContestar como={contesto} />}

      <header className="flex items-start gap-3">
        <LogoEmpresa empresa={p.empresaNombre} logoUrl={p.logoUrl} />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl leading-tight font-semibold text-navy">{p.titulo}</h1>
          <p className="text-ink-soft">
            {[p.empresaNombre, p.municipio].filter(Boolean).join(" · ")}
          </p>
          <p className="text-ink-soft">{[p.sueldo, p.turno].filter(Boolean).join(" · ")}</p>
          <EstadoChip estado={p.estado} />
        </div>
      </header>

      {nota && (
        <section className="flex flex-col gap-1.5 rounded-[20px] bg-navy-900 p-4 text-paper">
          <h2 className="text-sm font-semibold text-orange">{p.empresaNombre} te escribió</h2>
          <p className="text-lg leading-snug">{nota}</p>
        </section>
      )}

      {p.estado === "descartado" && (
        <div className="flex flex-col gap-4">
          <ZorroDice>{ESTADO_PARA_TI.descartado.texto}</ZorroDice>
          <Link to="/candidato/vacantes" className={clasesBoton("principal", true)}>
            Ver vacantes para ti
          </Link>
        </div>
      )}

      {fallo && !errorDelMensaje && <Aviso tono="error">{fallo}</Aviso>}

      {p.encuesta && (
        <AvisoEncuesta postulacionId={p.id} empresa={p.empresaNombre} cual={p.encuesta} />
      )}

      <Entrevistas
        entrevistas={p.entrevistas}
        puesto={p.titulo}
        empresa={p.empresaNombre}
        vacanteId={p.vacanteId}
        aviso={avisoEntrevista}
      />

      <Mensajes
        mensajes={p.mensajes}
        empresa={p.empresaNombre}
        error={errorDelMensaje}
        cerrado={
          p.estado === "retirada"
            ? "Retiraste tu postulación, así que aquí ya no se puede escribir."
            : hiloCerrado
              ? "Por ahora no se puede escribir en esta conversación. Tu mensaje no se envió."
              : null
        }
      />

      <Tarjeta className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-navy">Tu proceso</h2>
        <LineaDeTiempo pasos={p.historial} />
      </Tarjeta>

      {p.tieneVideo && (
        <Link
          to={`/video/${p.id}`}
          className="inline-flex min-h-11 items-center self-start font-semibold text-sky-600 hover:underline"
        >
          Ver mi video
        </Link>
      )}

      {p.enPausa && (
        <p className="text-ink-soft">
          <span className="font-semibold text-navy">La vacante no está disponible por ahora.</span>{" "}
          Tu postulación sigue guardada.
        </p>
      )}

      {p.vacanteAbierta && (
        <Link
          to={`/candidato/vacantes/${p.vacanteId}`}
          className="inline-flex min-h-11 items-center self-start font-semibold text-sky-600 hover:underline"
        >
          Ver la vacante
        </Link>
      )}

      {yaNoSePuede && (
        <ZorroDice>Tu postulación ya terminó, así que ya no se puede retirar.</ZorroDice>
      )}

      {p.sePuedeRetirar && (
        <details className="rounded-tarjeta border border-mist bg-paper-2 open:pb-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold text-sky-600">
            Retirar mi postulación
          </summary>
          <Form method="post" className="flex flex-col gap-3 px-4">
            <input type="hidden" name="intent" value="retirar" />
            <p className="text-ink-soft">
              Si la retiras, la empresa ya no te va a considerar para este puesto. Si te
              arrepientes, podrás volver a postularte en 2 días.
            </p>
            <button type="submit" className={clasesBoton("secundario", true)} disabled={enviando}>
              Sí, retirarla
            </button>
            {enviando && <EsperaColita texto="Retirando tu postulación…" />}
          </Form>
        </details>
      )}

      <Link
        to={`/reportar/vacante/${p.vacanteId}`}
        className="inline-flex min-h-11 items-center self-center text-sm text-ink-soft underline underline-offset-4 hover:text-navy"
      >
        Reportar vacante
      </Link>
    </MarcoCandidato>
  );
}
