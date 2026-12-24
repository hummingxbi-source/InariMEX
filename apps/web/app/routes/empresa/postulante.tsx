import {
  esquemaAgendarEntrevista,
  esquemaDescartar,
  esquemaEnviarMensaje,
  esquemaIdEntrevista,
  esquemaIdVacante,
  esquemaMoverPostulante,
  esquemaNotaInterna,
  esquemaReprogramarEntrevista,
  esquemaTerminarEntrevista,
} from "@inarimex/esquemas";
import { Aviso, Boton, IconoRegresar, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import {
  coincideEn,
  servicioDeEntrevistas,
  servicioDeMensajes,
  servicioDePostulantes,
} from "../../../server/dominios/empresa";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { sueldoCorto } from "../../features/vacantes/Marca";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import {
  Entrevistas,
  FormDescartar,
  Hilo,
  NotasInternas,
  RespuestasDescarte,
  VideoPresentacion,
} from "../../features/vacantes/PanelDePostulante";
import { ACCION_AVANZAR, NOMBRE_ESTADO_POSTULANTE } from "../../features/vacantes/Postulantes";
import { NOMBRE_GRADO, NOMBRE_TURNO, rangoDeSueldo } from "../../features/vacantes/textos";
import type { Route } from "./+types/postulante";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// RF-41 · Ver postulante (CV y proceso) y RF-42 · Mover en el embudo, uno a la vez.
// Al abrir a alguien nuevo queda como "visto" (D-026). El mensaje al mover lo ve el candidato.
// PENDIENTE: correo de contacto (D-028), respuestas de descarte, video, notas internas,
// agendar entrevista (RF-43) y mover a varios a la vez.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.cv.nombre ?? "Postulante"} · InariMex` }];
}

export const headers = encabezadosPrivados;

function idDePostulacion(params: { postulacionId?: string }) {
  const r = esquemaIdVacante.safeParse(params.postulacionId);
  if (!r.success) throw new NoEncontrado();
  return r.data;
}

const MENSAJE_HECHO: Record<string, string> = {
  en_revision: "Lo pasaste a revisión.",
  entrevista: "Lo pasaste a la etapa de entrevista. Agenda abajo cuándo será.",
  contratado: "Lo marcaste como contratado.",
  descartado: "Lo descartaste. Verá que la empresa siguió con otros perfiles.",
  nota: "Guardaste la nota.",
  nota_borrada: "Borraste la nota.",
  entrevista_agendada:
    "Agendaste la entrevista. Le avisamos para que confirme o pida otro horario.",
  entrevista_cambiada: "Propusiste un nuevo horario. Le avisamos.",
  entrevista_terminada: "Actualizaste la entrevista.",
};

const mesAnio = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );
/** Meses entre dos fechas "AAAA-MM-DD" (la experiencia que sigue cuenta hasta hoy). */
function mesesEntreFechas(inicio: string, fin: string | null, hoy = new Date()): number {
  const [ai, mi] = inicio.split("-").map(Number);
  const [af, mf] = fin ? fin.split("-").map(Number) : [hoy.getFullYear(), hoy.getMonth() + 1];
  if (!ai || !mi || !af || !mf) return 0;
  return Math.max(0, (af - ai) * 12 + (mf - mi));
}

const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const vacanteId = idDeVacante(params);
    const postulacionId = idDePostulacion(params);
    const d = await servicioDePostulantes(acceso.sesion, env).ver(
      acceso.usuario.id,
      vacanteId,
      postulacionId,
    );
    const [entrevistas, mensajes] = await Promise.all([
      servicioDeEntrevistas(acceso.sesion, env).listar(postulacionId),
      servicioDeMensajes(acceso.sesion, env).hilo(acceso.usuario.id, vacanteId, postulacionId),
    ]);
    const hecho = new URL(request.url).searchParams.get("hecho") ?? "";
    const meses = d.cv.experiencias.reduce((t, e) => t + mesesEntreFechas(e.inicio, e.fin), 0);
    return data(
      {
        empresa: empresa.nombreComercial,
        hecho: MENSAJE_HECHO[hecho] ?? null,
        vacante: d.vacante,
        postulacion: d.postulacion,
        siguientes: d.siguientes,
        fotoUrl: d.cv.fotoRuta
          ? `/empresa/vacantes/${d.vacante.id}/postulantes/${d.postulacion.postulacionId}/foto`
          : null,
        coincide: coincideEn(d.cv, d.vacante),
        cifras: {
          experiencia:
            meses >= 12
              ? `${Math.floor(meses / 12)} ${Math.floor(meses / 12) === 1 ? "año" : "años"}`
              : meses > 0
                ? `${meses} meses`
                : "Sin exp.",
          busca: d.cv.sueldoMin !== null ? sueldoCorto(d.cv.sueldoMin, d.cv.sueldoMin) : null,
          turno: d.cv.turnos[0] ? NOMBRE_TURNO[d.cv.turnos[0]] : null,
        },
        historial: d.historial.map((h) => ({
          estado: h.estado,
          nota: h.nota,
          fecha: fechaCorta(h.fecha),
        })),
        contacto: d.contacto,
        descarte: d.descarte,
        videoUid: d.videoUid,
        notas: d.notas.map((n) => ({
          id: n.id,
          texto: n.texto,
          autor: n.autor,
          mia: n.mia,
          fecha: fechaCorta(n.creadoEn),
        })),
        entrevistas: entrevistas.map((e) => ({
          id: e.id,
          numero: e.numero,
          modalidad: e.modalidad,
          iniciaEn: e.iniciaEn,
          duracionMin: e.duracionMin,
          enlace: e.enlace,
          quienRecibe: e.quienRecibe,
          indicaciones: e.indicaciones,
          estado: e.estado,
          respuesta: e.respuesta,
          cambiosHorario: e.cambiosHorario,
        })),
        mensajes: mensajes.map((m) => ({
          id: m.id,
          mio: m.mio,
          autorRol: m.autorRol,
          texto: m.texto,
          alertaContacto: m.alertaContacto,
          hora: fechaCorta(m.creadoEn),
        })),
        cv: {
          nombre: d.cv.nombre,
          municipio: d.cv.municipio,
          puestoDeseado: d.cv.puestoDeseado,
          resumen: d.cv.resumen,
          sueldo: rangoDeSueldo(d.cv.sueldoMin, d.cv.sueldoMax),
          turnos: d.cv.turnos.map((t) => NOMBRE_TURNO[t]),
          habilidades: d.cv.habilidades,
          idiomas: d.cv.idiomas,
          sinExperiencia: d.cv.sinExperiencia,
          experiencias: d.cv.experiencias.map((e) => ({
            puesto: e.puesto,
            empresa: e.empresa,
            periodo: `${mesAnio(e.inicio)} – ${e.fin ? mesAnio(e.fin) : "hoy"}`,
            anios: `${e.inicio.slice(0, 4)} a ${e.fin ? e.fin.slice(0, 4) : "hoy"}`,
            actual: e.fin === null,
            actividades: e.actividades,
          })),
          formaciones: d.cv.formaciones.map((f) => ({
            grado: NOMBRE_GRADO[f.grado],
            escuela: f.escuela,
            carrera: f.carrera,
          })),
          certificaciones: d.cv.certificaciones,
        },
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

function idDeEntrevista(valor: FormDataEntryValue | null): string {
  const r = esquemaIdEntrevista.safeParse(valor);
  if (!r.success) throw new NoEncontrado();
  return r.data;
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const vacanteId = idDeVacante(params);
    const postulacionId = idDePostulacion(params);
    const form = await request.formData();
    const intent = String(form.get("intent") ?? "mover");
    const uid = acceso.usuario.id;
    const postulantes = servicioDePostulantes(acceso.sesion, env);
    let hecho = "";

    switch (intent) {
      case "mover": {
        hecho = await postulantes.mover(
          uid,
          vacanteId,
          postulacionId,
          validar(esquemaMoverPostulante, datosDeFormulario(form)),
        );
        break;
      }
      case "descartar": {
        await postulantes.descartar(
          uid,
          vacanteId,
          postulacionId,
          validar(esquemaDescartar, datosDeFormulario(form)),
        );
        hecho = "descartado";
        break;
      }
      case "nota": {
        const { texto } = validar(esquemaNotaInterna, datosDeFormulario(form));
        await postulantes.agregarNota(uid, vacanteId, postulacionId, texto);
        hecho = "nota";
        break;
      }
      case "borrar_nota": {
        await postulantes.borrarNota(
          uid,
          vacanteId,
          postulacionId,
          idDeEntrevista(form.get("notaId")),
        );
        hecho = "nota_borrada";
        break;
      }
      case "mensaje": {
        const { texto } = validar(esquemaEnviarMensaje, datosDeFormulario(form));
        await servicioDeMensajes(acceso.sesion, env).enviar(uid, vacanteId, postulacionId, texto);
        break;
      }
      case "agendar": {
        await servicioDeEntrevistas(acceso.sesion, env).agendar(
          uid,
          vacanteId,
          postulacionId,
          validar(esquemaAgendarEntrevista, datosDeFormulario(form)),
        );
        hecho = "entrevista_agendada";
        break;
      }
      case "reprogramar": {
        const { iniciaEn } = validar(esquemaReprogramarEntrevista, datosDeFormulario(form));
        await servicioDeEntrevistas(acceso.sesion, env).reprogramar(
          uid,
          vacanteId,
          idDeEntrevista(form.get("entrevistaId")),
          iniciaEn,
        );
        hecho = "entrevista_cambiada";
        break;
      }
      case "terminar": {
        const { estado } = validar(esquemaTerminarEntrevista, datosDeFormulario(form));
        await servicioDeEntrevistas(acceso.sesion, env).terminar(
          uid,
          vacanteId,
          idDeEntrevista(form.get("entrevistaId")),
          estado,
        );
        hecho = "entrevista_terminada";
        break;
      }
      default:
        throw new NoEncontrado();
    }

    const sufijo = hecho ? `?hecho=${hecho}` : "";
    return redirect(`/empresa/vacantes/${vacanteId}/postulantes/${postulacionId}${sufijo}`, {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-navy">{titulo}</h2>
      {children}
    </section>
  );
}

export default function Postulante({ loaderData, actionData }: Route.ComponentProps) {
  const {
    vacante,
    postulacion,
    siguientes,
    historial,
    cv,
    hecho,
    descarte,
    videoUid,
    notas,
    entrevistas,
    mensajes,
  } = loaderData;
  const navegacion = useNavigation();
  const enviando = (a: string) =>
    navegacion.state === "submitting" && navegacion.formData?.get("a") === a;
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <header className="-mx-4 -mt-6 flex flex-col sm:mx-0 sm:mt-0">
        <div className="relative">
          {loaderData.fotoUrl ? (
            <img
              src={loaderData.fotoUrl}
              alt={`Foto de ${cv.nombre ?? "la persona"}`}
              className="aspect-[4/3] w-full object-cover object-top sm:rounded-t-[24px]"
            />
          ) : (
            <div className="flex aspect-[2/1] w-full items-center justify-center bg-sky-100 sm:rounded-t-[24px]">
              <span className="text-5xl font-semibold text-navy" aria-hidden="true">
                {(cv.nombre ?? "?")
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")}
              </span>
            </div>
          )}
          <Link
            to={`/empresa/vacantes/${vacante.id}/postulantes`}
            aria-label={`Regresar a los postulantes de ${vacante.titulo}`}
            className="absolute top-3 left-3 flex size-11 items-center justify-center rounded-full bg-paper-2 text-navy"
          >
            <IconoRegresar tamano={20} />
          </Link>
          <span className="absolute top-4 right-3 rounded-full bg-navy-900 px-3 py-1.5 text-sm font-semibold text-paper">
            {NOMBRE_ESTADO_POSTULANTE[postulacion.estado]}
          </span>
        </div>
        <div className="relative -mt-6 flex items-end justify-between gap-3 rounded-t-[24px] bg-navy-900 px-5 pt-4 pb-5 text-paper">
          <div className="flex min-w-0 flex-col">
            <h1 className="text-2xl leading-tight font-semibold">{cv.nombre ?? "Sin nombre"}</h1>
            <p className="text-sky-200">
              {[cv.puestoDeseado, cv.municipio].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-3xl leading-none font-semibold text-orange tabular-nums">
              {postulacion.coincidencia}%
            </p>
            <p className="text-xs text-sky-300">coincide</p>
          </div>
        </div>
      </header>

      <dl className="-mt-2 grid grid-cols-3 divide-x divide-mist">
        {[
          [loaderData.cifras.experiencia, "experiencia"],
          [loaderData.cifras.busca, "busca al mes"],
          [loaderData.cifras.turno, "turno"],
        ].map(([valor, etiqueta], i) => (
          <div key={etiqueta} className={`flex flex-col-reverse ${i === 0 ? "pr-3" : "px-3"}`}>
            <dt className="text-sm text-ink-muted">{etiqueta}</dt>
            <dd className="text-xl font-semibold text-navy">{valor ?? "—"}</dd>
          </div>
        ))}
      </dl>

      {loaderData.coincide.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Coincide con tu vacante en
          </h2>
          <ul className="flex flex-wrap gap-2">
            {loaderData.coincide.map((c) => (
              <li
                key={c.nombre}
                className={
                  c.si
                    ? "rounded-full bg-navy px-3.5 py-1.5 text-sm font-semibold text-paper-2"
                    : "rounded-full border-[1.5px] border-dashed border-orange-texto px-3.5 py-1.5 text-sm font-semibold text-orange-texto"
                }
              >
                {c.nombre}
                {c.detalle ? `: ${c.detalle}` : ""}
                {!c.si && <span className="sr-only"> (no coincide)</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <RespuestasDescarte cumple={descarte.cumple} respuestas={descarte.respuestas} />
      {videoUid && <VideoPresentacion uid={videoUid} />}

      {cv.experiencias.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Trayectoria
          </h2>
          <ol className="flex flex-col">
            {cv.experiencias.map((e, i) => {
              const ultima = i === cv.experiencias.length - 1;
              return (
                <li key={`${e.puesto}-${e.periodo}`} className="flex gap-3.5">
                  <span className="w-[5.5rem] shrink-0 pt-0.5 text-sm text-ink-muted">
                    {e.anios}
                  </span>
                  <span className="flex flex-col items-center">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-3 shrink-0 rounded-full ${e.actual ? "bg-orange" : "bg-sky-300"}`}
                    />
                    {!ultima && <span aria-hidden="true" className="w-0.5 grow bg-sky-200" />}
                  </span>
                  <span className={`flex flex-col ${ultima ? "" : "pb-4"}`}>
                    <span className="font-semibold text-navy">{e.puesto}</span>
                    <span className="text-sm text-ink-soft">{e.empresa}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {hecho && <Aviso tono="exito">{hecho}</Aviso>}
      {error && <Aviso tono="error">{error}</Aviso>}

      {siguientes.avanzar && (
        // key: al cambiar de estado, el formulario se arma de nuevo y el mensaje queda vacío.
        <Form key={postulacion.estado} method="post" className="flex flex-col gap-3">
          <input type="hidden" name="intent" value="mover" />
          <input type="hidden" name="a" value={siguientes.avanzar} />
          <label className="flex flex-col gap-1.5">
            <span className="font-medium text-navy">Mensaje para el candidato (opcional)</span>
            <textarea
              name="nota"
              maxLength={500}
              rows={2}
              placeholder={
                siguientes.avanzar === "entrevista"
                  ? "Ej. Te esperamos el jueves a las 10:00 en recepción."
                  : "Lo verá en su proceso."
              }
              className="rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy"
            />
          </label>
          <Boton type="submit" anchoCompleto cargando={enviando(siguientes.avanzar)}>
            {ACCION_AVANZAR[siguientes.avanzar]}
          </Boton>
        </Form>
      )}

      <Tarjeta className="flex flex-col gap-5">
        <Seccion titulo="Contacto">
          {loaderData.contacto ? (
            <p className="text-ink-soft">
              {[
                loaderData.contacto.celular && `Celular: ${loaderData.contacto.celular}`,
                loaderData.contacto.correo && `Correo: ${loaderData.contacto.correo}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : (
            <p className="text-ink-soft">
              Verás su celular y su correo cuando confirme una entrevista.
            </p>
          )}
        </Seccion>
        {cv.resumen && (
          <Seccion titulo="Sobre mí">
            <p className="whitespace-pre-line text-ink-soft">{cv.resumen}</p>
          </Seccion>
        )}
        <Seccion titulo="Lo que busca">
          <p className="text-ink-soft">
            {[cv.sueldo, cv.turnos.join(", ")].filter(Boolean).join(" · ") || "Sin especificar"}
          </p>
        </Seccion>
        {cv.formaciones.length > 0 && (
          <Seccion titulo="Escolaridad">
            <ul className="flex flex-col gap-1">
              {cv.formaciones.map((f) => (
                <li key={`${f.grado}-${f.escuela}`} className="text-ink-soft">
                  <span className="font-medium text-navy">{f.grado}</span>
                  {f.carrera ? ` en ${f.carrera}` : ""} · {f.escuela}
                </li>
              ))}
            </ul>
          </Seccion>
        )}
        {(cv.habilidades.length > 0 || cv.certificaciones.length > 0) && (
          <Seccion titulo="Habilidades y certificaciones">
            <p className="text-ink-soft">
              {[...cv.habilidades, ...cv.certificaciones.map((c) => c.nombre)].join(", ")}
            </p>
          </Seccion>
        )}
        {cv.idiomas.length > 0 && (
          <Seccion titulo="Idiomas">
            <p className="text-ink-soft">{cv.idiomas.join(", ")}</p>
          </Seccion>
        )}
      </Tarjeta>

      <Tarjeta className="flex flex-col gap-3">
        <h2 className="font-semibold text-navy">Proceso</h2>
        <ol className="flex flex-col gap-2">
          {historial.map((h) => (
            <li key={`${h.estado}-${h.fecha}`} className="flex flex-col">
              <span className="text-navy">
                <span className="font-medium">{NOMBRE_ESTADO_POSTULANTE[h.estado]}</span>
                <span className="ml-2 text-sm text-ink-muted">{h.fecha}</span>
              </span>
              {h.nota && <span className="text-ink-soft">Mensaje: {h.nota}</span>}
            </li>
          ))}
        </ol>
      </Tarjeta>

      {(entrevistas.length > 0 ||
        ["en_revision", "entrevista", "contratado"].includes(postulacion.estado)) && (
        <Tarjeta className="flex flex-col gap-3">
          <Entrevistas entrevistas={entrevistas} sucursalDeLaVacante={null} />
        </Tarjeta>
      )}

      <Tarjeta className="flex flex-col gap-3">
        <Hilo mensajes={mensajes} />
      </Tarjeta>

      <Tarjeta className="flex flex-col gap-3">
        <NotasInternas notas={notas} />
      </Tarjeta>

      {siguientes.puedeDescartar && <FormDescartar />}
    </MarcoEmpresa>
  );
}
