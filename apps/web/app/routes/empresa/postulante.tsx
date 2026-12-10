import { esquemaIdVacante, esquemaMoverPostulante } from "@inarimex/esquemas";
import { Aviso, Boton, IconoRegresar, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDePostulantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import {
  ACCION_AVANZAR,
  Iniciales,
  InsigniaPostulante,
  NOMBRE_ESTADO_POSTULANTE,
} from "../../features/vacantes/Postulantes";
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
  entrevista: "Lo invitaste a entrevista. Ya lo ve en su proceso.",
  contratado: "Lo marcaste como contratado.",
  descartado: "Lo descartaste. Verá que la empresa siguió con otros perfiles.",
};

const mesAnio = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );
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
    const d = await servicioDePostulantes(acceso.sesion, env).ver(
      acceso.usuario.id,
      idDeVacante(params),
      idDePostulacion(params),
    );
    const hecho = new URL(request.url).searchParams.get("hecho") ?? "";
    return data(
      {
        empresa: empresa.nombreComercial,
        hecho: MENSAJE_HECHO[hecho] ?? null,
        vacante: d.vacante,
        postulacion: d.postulacion,
        siguientes: d.siguientes,
        historial: d.historial.map((h) => ({
          estado: h.estado,
          nota: h.nota,
          fecha: fechaCorta(h.fecha),
        })),
        cv: {
          nombre: d.cv.nombre,
          celular: d.cv.celular,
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

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const vacanteId = idDeVacante(params);
    const postulacionId = idDePostulacion(params);
    const datos = validar(esquemaMoverPostulante, datosDeFormulario(await request.formData()));
    const nuevo = await servicioDePostulantes(acceso.sesion, env).mover(
      acceso.usuario.id,
      vacanteId,
      postulacionId,
      datos,
    );
    return redirect(`/empresa/vacantes/${vacanteId}/postulantes/${postulacionId}?hecho=${nuevo}`, {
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
  const { vacante, postulacion, siguientes, historial, cv, hecho } = loaderData;
  const navegacion = useNavigation();
  const enviando = (a: string) =>
    navegacion.state === "submitting" && navegacion.formData?.get("a") === a;
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <nav aria-label="Regresar">
        <Link
          to={`/empresa/vacantes/${vacante.id}/postulantes`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sky-600 underline-offset-4 hover:underline"
        >
          <IconoRegresar tamano={18} />
          Postulantes de {vacante.titulo}
        </Link>
      </nav>

      <header className="flex items-start gap-3">
        <Iniciales nombre={cv.nombre} />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold text-navy">{cv.nombre ?? "Sin nombre"}</h1>
          <p className="text-ink-soft">
            {[cv.puestoDeseado, cv.municipio].filter(Boolean).join(" · ")}
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-navy px-2.5 py-0.5 text-sm font-semibold text-paper-2 tabular-nums">
              {postulacion.coincidencia}% de coincidencia
            </span>
            <InsigniaPostulante estado={postulacion.estado} />
          </div>
        </div>
      </header>

      {hecho && <Aviso tono="exito">{hecho}</Aviso>}
      {error && <Aviso tono="error">{error}</Aviso>}

      {siguientes.avanzar && (
        // key: al cambiar de estado, el formulario se arma de nuevo y el mensaje queda vacío.
        <Form key={postulacion.estado} method="post" className="flex flex-col gap-3">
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
          <p className="text-ink-soft">
            {cv.celular ? `Celular: ${cv.celular}` : "Sin celular registrado"}
          </p>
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
        <Seccion titulo="Experiencia">
          {cv.experiencias.length === 0 ? (
            <p className="text-ink-soft">
              {cv.sinExperiencia ? "Busca su primer empleo." : "Sin experiencia registrada."}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {cv.experiencias.map((e) => (
                <li key={`${e.puesto}-${e.periodo}`} className="flex flex-col">
                  <span className="font-medium text-navy">
                    {e.puesto} · {e.empresa}
                  </span>
                  <span className="text-sm text-ink-muted">{e.periodo}</span>
                  {e.actividades && <span className="text-ink-soft">{e.actividades}</span>}
                </li>
              ))}
            </ul>
          )}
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

      {siguientes.puedeDescartar && (
        <details className="flex flex-col gap-3 border-t border-mist pt-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-orange-texto">
            Descartar
          </summary>
          <Form method="post" className="mt-3 flex flex-col gap-3">
            <p className="text-ink-soft">
              Verá que la empresa siguió con otros perfiles. Ya no se puede deshacer.
            </p>
            <input type="hidden" name="a" value="descartado" />
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-navy">Mensaje para el candidato (opcional)</span>
              <textarea
                name="nota"
                maxLength={500}
                rows={2}
                placeholder="Ej. Gracias por tu interés; buscamos a alguien con más experiencia."
                className="rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy"
              />
            </label>
            <Boton type="submit" variante="secundario" cargando={enviando("descartado")}>
              Sí, descartar
            </Boton>
          </Form>
        </details>
      )}
    </MarcoEmpresa>
  );
}
