import { esquemaExperiencia } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton, Tarjeta } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { validar, verificarOrigen } from "../../../server/nucleo";
import { hayBorrador } from "../../features/cv/borrador";
import { EstadoBorrador } from "../../features/cv/EstadoBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { mesCorto } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import type { Route } from "./+types/cv-experiencia";
import {
  claveDeBorrador,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
  quiereDatos,
} from "./acceso.server";
import { procesarRenglon } from "./renglones.server";

// RF-10, paso 2 · Experiencia: puestos anteriores o "Aún no tengo experiencia".

export function meta(_: Route.MetaArgs) {
  return [{ title: "Experiencia · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await servicioDeCv(sesion, env).obtener(usuario.id);
  return data(
    {
      porcentaje: calcularProgreso(cv).porcentaje,
      claveBorrador: await claveDeBorrador(usuario.id, "experiencia"),
      experiencias: cv.experiencias,
      sinExperiencia: cv.sinExperiencia,
    },
    { headers: encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const servicio = servicioDeCv(acceso.sesion, env);
    const formulario = await request.formData();
    await procesarRenglon(
      formulario,
      acceso.usuario.id,
      servicio,
      (datos) => servicio.agregarExperiencia(acceso.usuario.id, validar(esquemaExperiencia, datos)),
      ["experiencias"],
    );
    if (quiereDatos(formulario)) return data({ ok: true as const }, { headers: encabezados });
    return redirect(new URL(request.url).pathname, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function CvExperiencia({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const enviando = navegacion.state === "submitting";
  const { experiencias, sinExperiencia } = loaderData;
  const campos = (actionData && "campos" in actionData && actionData.campos) || {};
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const [formularioAbierto, setFormularioAbierto] = useState(experiencias.length === 0);
  const [actual, setActual] = useState(false);
  const borrador = useBorrador({
    clave: loaderData.claveBorrador,
    modo: "cola",
    alRestaurar: (form) => {
      const casilla = form.elements.namedItem("actual");
      if (casilla instanceof HTMLInputElement) setActual(casilla.checked);
    },
  });
  // Si quedó una experiencia a medias en el celular, se abre el formulario para recuperarla.
  useEffect(() => {
    if (hayBorrador(loaderData.claveBorrador)) setFormularioAbierto(true);
  }, [loaderData.claveBorrador]);

  return (
    <MarcoCandidato>
      <PasoCv
        paso="experiencia"
        porcentaje={loaderData.porcentaje}
        descripcion="Empieza por tu trabajo más reciente. Si es tu primer empleo, márcalo abajo."
      >
        {error && <Aviso tono="error">{error}</Aviso>}

        {experiencias.length > 0 && (
          <ul className="flex flex-col gap-3">
            {experiencias.map((e) => (
              <li key={e.id}>
                <Tarjeta className="flex items-start justify-between gap-3 p-4 sm:p-4">
                  <div className="flex min-w-0 flex-col">
                    <p className="font-semibold text-navy">{e.puesto}</p>
                    <p className="text-ink-soft">{e.empresa}</p>
                    <p className="text-sm text-ink-muted">
                      {mesCorto(e.inicio)} – {mesCorto(e.fin)}
                    </p>
                  </div>
                  <Form method="post">
                    <input type="hidden" name="intencion" value="borrar" />
                    <input type="hidden" name="tipo" value="experiencias" />
                    <input type="hidden" name="id" value={e.id} />
                    <Boton type="submit" variante="texto" aria-label={`Borrar ${e.puesto}`}>
                      Borrar
                    </Boton>
                  </Form>
                </Tarjeta>
              </li>
            ))}
          </ul>
        )}

        {experiencias.length === 0 && (
          <Form method="post">
            <input type="hidden" name="intencion" value="sin_experiencia" />
            <Casilla
              etiqueta="Aún no tengo experiencia"
              name="sinExperiencia"
              defaultChecked={sinExperiencia}
              onChange={(evento) => evento.currentTarget.form?.requestSubmit()}
            />
          </Form>
        )}

        {!sinExperiencia &&
          (formularioAbierto ? (
            <Tarjeta>
              <Form method="post" noValidate className="flex flex-col gap-4" {...borrador.props}>
                <h2 className="text-lg font-semibold text-navy">Agregar experiencia</h2>
                <input type="hidden" name="intencion" value="agregar" />
                <input type="hidden" name="tipo" value="experiencias" />
                <Campo
                  etiqueta="Puesto"
                  name="puesto"
                  required
                  maxLength={120}
                  error={campos.puesto}
                />
                <Campo
                  etiqueta="Empresa o lugar"
                  name="empresa"
                  required
                  maxLength={120}
                  error={campos.empresa}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo
                    etiqueta="Empezaste en"
                    name="inicio"
                    type="month"
                    required
                    error={campos.inicio}
                  />
                  {!actual && (
                    <Campo etiqueta="Terminaste en" name="fin" type="month" error={campos.fin} />
                  )}
                </div>
                <Casilla
                  etiqueta="Trabajo aquí actualmente"
                  name="actual"
                  defaultChecked={actual}
                  onChange={(evento) => setActual(evento.currentTarget.checked)}
                />
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium text-ink-soft">Qué hacías (opcional)</span>
                  <textarea
                    name="actividades"
                    rows={3}
                    maxLength={600}
                    className="rounded-campo border border-mist bg-paper-2 px-4 py-3 text-base text-navy focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200"
                  />
                </label>
                <EstadoBorrador estado={borrador.estado} />
                <Boton type="submit" variante="secundario" cargando={enviando}>
                  Agregar
                </Boton>
              </Form>
            </Tarjeta>
          ) : (
            <Boton variante="contorno" onClick={() => setFormularioAbierto(true)}>
              Agregar otra experiencia
            </Boton>
          ))}

        <Link to={rutaSiguiente("experiencia")} className={clasesBoton("principal", true)}>
          Seguir
        </Link>
      </PasoCv>
    </MarcoCandidato>
  );
}
