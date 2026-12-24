import { esquemaIdEquipo, esquemaIdVacante } from "@inarimex/esquemas";
import { Aviso, Boton, IconoRegresar, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect } from "react-router";
import { servicioDeTalento } from "../../../server/dominios/empresa";
import { EntradaInvalida, NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NOMBRE_GRADO, NOMBRE_TURNO, rangoDeSueldo } from "../../features/vacantes/textos";
import type { Route } from "./+types/talento-perfil";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-45 · Ver el CV completo de alguien de la base. Abrirlo gasta del límite del plan (la base lo
// cuenta una vez cada 30 días por persona). Sin contacto ni foto.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.cv?.nombre ?? "Candidato"} · InariMex` }];
}

export const headers = encabezadosPrivados;

function idDeCandidato(params: { candidatoId?: string }): string {
  const r = esquemaIdEquipo.safeParse(params.candidatoId);
  if (!r.success) throw new NoEncontrado();
  return r.data;
}

const mesAnio = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const candidatoId = idDeCandidato(params);
    const talento = servicioDeTalento(acceso.sesion, env);
    const vacantes = await talento.vacantesParaInvitar();
    let cv = null;
    let bloqueado: string | null = null;
    try {
      cv = await talento.verCv(candidatoId);
    } catch (e) {
      if (e instanceof EntradaInvalida)
        bloqueado = String(e.campos.formulario ?? "No puedes abrir este CV.");
      else throw e;
    }
    return data(
      {
        empresa: empresa.nombreComercial,
        candidatoId,
        vacantes,
        bloqueado,
        cv: cv
          ? {
              nombre: cv.nombre,
              municipio: cv.municipio,
              puestoDeseado: cv.puestoDeseado,
              resumen: cv.resumen,
              sueldo: rangoDeSueldo(cv.sueldoMin, cv.sueldoMax),
              turnos: cv.turnos.map((t) => NOMBRE_TURNO[t]),
              habilidades: cv.habilidades,
              idiomas: cv.idiomas,
              sinExperiencia: cv.sinExperiencia,
              experiencias: cv.experiencias.map((e) => ({
                puesto: e.puesto,
                empresa: e.empresa,
                periodo: `${mesAnio(e.inicio)} – ${e.fin ? mesAnio(e.fin) : "hoy"}`,
                actividades: e.actividades,
              })),
              formaciones: cv.formaciones.map((f) => ({
                grado: NOMBRE_GRADO[f.grado],
                escuela: f.escuela,
                carrera: f.carrera,
              })),
              certificaciones: cv.certificaciones.map((c) => c.nombre),
            }
          : null,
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
    const candidatoId = idDeCandidato(params);
    const form = await request.formData();
    const intent = String(form.get("intent") ?? "");
    const talento = servicioDeTalento(acceso.sesion, env);

    if (intent === "guardar") await talento.guardar(candidatoId);
    else if (intent === "invitar") {
      await talento.invitar(esquemaIdVacante.parse(form.get("vacanteId")), candidatoId);
    } else throw new NoEncontrado();

    return redirect(`/empresa/talento/${candidatoId}?hecho=${intent}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const campo =
  "rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy focus-visible:outline-3 focus-visible:outline-sky-500";

export default function TalentoPerfil({ loaderData, actionData }: Route.ComponentProps) {
  const { cv, bloqueado, vacantes } = loaderData;
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;

  return (
    <MarcoEmpresa empresa={loaderData.empresa} titulo={cv?.nombre ?? "Candidato"}>
      <Link
        to="/empresa/talento"
        className="inline-flex items-center gap-1.5 self-start text-sky-600 underline-offset-4 hover:underline"
      >
        <IconoRegresar tamano={18} /> Volver a la búsqueda
      </Link>

      {bloqueado && <Aviso tono="atencion">{bloqueado}</Aviso>}
      {error && <Aviso tono="error">{error}</Aviso>}

      {cv && (
        <>
          <Tarjeta className="flex flex-col gap-5">
            <div className="flex flex-col">
              <h1 className="text-2xl font-semibold text-navy">{cv.nombre ?? "Sin nombre"}</h1>
              <p className="text-ink-soft">
                {[cv.puestoDeseado, cv.municipio].filter(Boolean).join(" · ")}
              </p>
            </div>
            {cv.resumen && <p className="whitespace-pre-line text-ink-soft">{cv.resumen}</p>}
            <p className="text-ink-soft">
              Busca:{" "}
              {[cv.sueldo, cv.turnos.join(", ")].filter(Boolean).join(" · ") || "Sin especificar"}
            </p>
            {cv.experiencias.length > 0 && (
              <section className="flex flex-col gap-2">
                <h2 className="font-semibold text-navy">Trayectoria</h2>
                <ul className="flex flex-col gap-2">
                  {cv.experiencias.map((e) => (
                    <li key={`${e.puesto}-${e.periodo}`}>
                      <p className="font-medium text-navy">{e.puesto}</p>
                      <p className="text-sm text-ink-soft">
                        {e.empresa} · {e.periodo}
                      </p>
                      {e.actividades && <p className="text-sm text-ink-muted">{e.actividades}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {cv.formaciones.length > 0 && (
              <section className="flex flex-col gap-1">
                <h2 className="font-semibold text-navy">Escolaridad</h2>
                {cv.formaciones.map((f) => (
                  <p key={`${f.grado}-${f.escuela}`} className="text-ink-soft">
                    <span className="font-medium text-navy">{f.grado}</span>
                    {f.carrera ? ` en ${f.carrera}` : ""} · {f.escuela}
                  </p>
                ))}
              </section>
            )}
            {(cv.habilidades.length > 0 || cv.certificaciones.length > 0) && (
              <section className="flex flex-col gap-1">
                <h2 className="font-semibold text-navy">Habilidades y certificaciones</h2>
                <p className="text-ink-soft">
                  {[...cv.habilidades, ...cv.certificaciones].join(", ")}
                </p>
              </section>
            )}
            {cv.idiomas.length > 0 && (
              <section className="flex flex-col gap-1">
                <h2 className="font-semibold text-navy">Idiomas</h2>
                <p className="text-ink-soft">{cv.idiomas.join(", ")}</p>
              </section>
            )}
          </Tarjeta>

          <div className="flex flex-wrap items-end gap-3">
            <Form method="post">
              <input type="hidden" name="intent" value="guardar" />
              <Boton type="submit" variante="contorno">
                Guardar en mi lista
              </Boton>
            </Form>
            {vacantes.length > 0 && (
              <Form method="post" className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="intent" value="invitar" />
                <label className="flex flex-col gap-1.5">
                  <span className="font-medium text-navy">Invitar a postularse</span>
                  <select name="vacanteId" required className={campo}>
                    <option value="">Elige una vacante…</option>
                    {vacantes.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.titulo}
                      </option>
                    ))}
                  </select>
                </label>
                <Boton type="submit" variante="secundario">
                  Invitar
                </Boton>
              </Form>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            Verás su celular y su correo cuando confirme una entrevista. Su CV no se puede
            descargar.
          </p>
        </>
      )}
    </MarcoEmpresa>
  );
}
