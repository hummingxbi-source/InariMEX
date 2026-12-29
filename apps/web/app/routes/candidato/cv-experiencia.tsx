import { esquemaExperiencia } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton, Tarjeta } from "@inarimex/ui";
import { useCallback, useEffect, useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { validar, verificarOrigen } from "../../../server/nucleo";
import { AvisoBorrador } from "../../features/cv/AvisoBorrador";
import { tieneDatos, useAgregado } from "../../features/cv/agregados";
import { leerBorrador } from "../../features/cv/borrador";
import { guardarConBorrador } from "../../features/cv/guardarConBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { mesCorto } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import { AvisoZorro } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-experiencia";
import {
  cuentaDelBorrador,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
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
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data(
    {
      cuenta: await cuentaDelBorrador({ usuario }),
      porcentaje: calcularProgreso(cv).porcentaje,
      pasosHechos: calcularProgreso(cv).pasos,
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
    await procesarRenglon(
      await request.formData(),
      acceso.usuario.id,
      servicio,
      (datos) => servicio.agregarExperiencia(acceso.usuario.id, validar(esquemaExperiencia, datos)),
      ["experiencias"],
    );
    return redirect(new URL(request.url).pathname, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export function clientAction({ request, serverAction }: Route.ClientActionArgs) {
  return guardarConBorrador(request, serverAction);
}

export default function CvExperiencia({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const enviando = navegacion.state === "submitting";
  const { experiencias, sinExperiencia } = loaderData;
  const campos = actionData?.campos ?? {};
  const [formularioAbierto, setFormularioAbierto] = useState(experiencias.length === 0);
  const [actual, setActual] = useState(false);
  const [pendiente, setPendiente] = useState(false);
  const clave = `${loaderData.cuenta}:experiencia`;
  const borrador = useBorrador(clave, actionData);
  // Con un trabajo a medio escribir, el formulario sale abierto.
  useEffect(() => {
    if (leerBorrador(clave)) setFormularioAbierto(true);
  }, [clave]);
  const agregado = useAgregado(
    experiencias,
    useCallback((e: (typeof experiencias)[number]) => `${e.puesto} en ${e.empresa}`, []),
  );

  return (
    <MarcoCandidato amplio>
      <PasoCv
        paso="experiencia"
        porcentaje={loaderData.porcentaje}
        pasosHechos={loaderData.pasosHechos}
        descripcion="Cuéntame de tu trabajo más reciente. Si es tu primer empleo, márcalo abajo y seguimos."
      >
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

        {experiencias.length > 0 && (
          <ul className="flex flex-col gap-3">
            {experiencias.map((e) => (
              <li
                key={e.id}
                className="transition duration-300 ease-out starting:-translate-y-2 starting:opacity-0 motion-reduce:transition-none"
              >
                <Tarjeta className="flex items-start justify-between gap-3 p-4 sm:p-4">
                  <div className="flex min-w-0 flex-col">
                    <p className="font-semibold text-navy">{e.puesto}</p>
                    <p className="text-ink-soft">{e.empresa}</p>
                    <p className="text-sm text-ink-muted">
                      {mesCorto(e.inicio)} – {mesCorto(e.fin)}
                    </p>
                  </div>
                  <Form method="post" preventScrollReset>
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
          <Form method="post" preventScrollReset>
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
              <Form
                key={experiencias.length}
                {...borrador.props}
                method="post"
                noValidate
                preventScrollReset
                onInput={() => {
                  setPendiente(false);
                  borrador.props.onInput();
                }}
                className="flex flex-col gap-4"
              >
                {agregado && (
                  <AvisoZorro>
                    ¡Listo! Ya agregué <strong>{agregado}</strong>. ¿Tuviste otro trabajo? Escríbelo
                    aquí.
                  </AvisoZorro>
                )}
                <h2 className="text-lg font-semibold text-navy">
                  {experiencias.length > 0 ? "Agregar otro trabajo" : "Agregar experiencia"}
                </h2>
                <input type="hidden" name="intencion" value="agregar" />
                <input type="hidden" name="tipo" value="experiencias" />
                <AvisoBorrador clave={clave} borrador={borrador} />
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

        {pendiente && (
          <Aviso tono="atencion">
            Escribiste un trabajo pero no lo agregaste. Toca <strong>Agregar</strong> para
            guardarlo, o borra lo que escribiste para seguir.
          </Aviso>
        )}
        <Link
          to={rutaSiguiente("experiencia")}
          className={clasesBoton("principal", true)}
          onClick={(evento) => {
            // Que no se pierda lo que escribió en "Agregar" sin guardarlo.
            if (tieneDatos(borrador.formulario)) {
              evento.preventDefault();
              setPendiente(true);
              borrador.formulario?.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }}
        >
          Seguir
        </Link>
      </PasoCv>
    </MarcoCandidato>
  );
}
