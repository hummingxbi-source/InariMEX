import { esquemaCertificacion, esquemaFormacion, GRADOS } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton, Tarjeta } from "@inarimex/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { validar, verificarOrigen } from "../../../server/nucleo";
import { tieneDatos, useAgregado } from "../../features/cv/agregados";
import { EstadoBorrador } from "../../features/cv/EstadoBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { Seleccion } from "../../features/cv/Seleccion";
import { CERTIFICACIONES_SUGERIDAS, NOMBRE_GRADO } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import type { Route } from "./+types/cv-formacion";
import {
  claveDeBorrador,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
  quiereDatos,
} from "./acceso.server";
import { procesarRenglon } from "./renglones.server";

// RF-10, paso 3 · Formación: estudios, cursos y certificaciones sugeridas por sector.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Formación · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await servicioDeCv(sesion, env).obtener(usuario.id);
  return data(
    {
      porcentaje: calcularProgreso(cv).porcentaje,
      claveBorrador: await claveDeBorrador(usuario.id, "formacion"),
      formaciones: cv.formaciones,
      certificaciones: cv.certificaciones,
      sugeridas: cv.sector ? CERTIFICACIONES_SUGERIDAS[cv.sector] : [],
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
    const id = acceso.usuario.id;
    const formulario = await request.formData();
    await procesarRenglon(
      formulario,
      id,
      servicio,
      (datos, tipo) =>
        tipo === "certificaciones"
          ? servicio.agregarCertificacion(id, validar(esquemaCertificacion, datos))
          : servicio.agregarFormacion(id, validar(esquemaFormacion, datos)),
      ["formaciones", "certificaciones"],
    );
    if (quiereDatos(formulario)) return data({ ok: true as const }, { headers: encabezados });
    return redirect(new URL(request.url).pathname, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

function BotonBorrar({ tipo, id, nombre }: { tipo: string; id: string; nombre: string }) {
  return (
    <Form method="post" preventScrollReset>
      <input type="hidden" name="intencion" value="borrar" />
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="id" value={id} />
      <Boton type="submit" variante="texto" aria-label={`Borrar ${nombre}`}>
        Borrar
      </Boton>
    </Form>
  );
}

export default function CvFormacion({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const enviando = navegacion.state === "submitting";
  const tipoEnviado = navegacion.formData?.get("tipo");
  const { formaciones, certificaciones, sugeridas } = loaderData;
  const campos = (actionData && "campos" in actionData && actionData.campos) || {};
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const [enCurso, setEnCurso] = useState(false);
  const [nombreCert, setNombreCert] = useState("");
  const borradorEstudios = useBorrador({
    clave: `${loaderData.claveBorrador}:estudios`,
    modo: "cola",
    alRestaurar: (form) => {
      const casilla = form.elements.namedItem("enCurso");
      if (casilla instanceof HTMLInputElement) setEnCurso(casilla.checked);
    },
  });
  const borradorCursos = useBorrador({
    clave: `${loaderData.claveBorrador}:cursos`,
    modo: "cola",
    alRestaurar: (form) => {
      const nombre = form.elements.namedItem("nombre");
      if (nombre instanceof HTMLInputElement) setNombreCert(nombre.value);
    },
  });
  const yaTiene = new Set(certificaciones.map((c) => c.nombre.toLowerCase()));
  const [pendiente, setPendiente] = useState(false);
  const formEstudios = useRef<HTMLFormElement>(null);
  const formCursos = useRef<HTMLFormElement>(null);
  const estudioAgregado = useAgregado(
    formaciones,
    useCallback(
      (f: (typeof formaciones)[number]) => `${NOMBRE_GRADO[f.grado]} en ${f.escuela}`,
      [],
    ),
  );
  const cursoAgregado = useAgregado(
    certificaciones,
    useCallback((c: (typeof certificaciones)[number]) => c.nombre, []),
  );
  // Al agregar, los formularios se vacían (se montan de nuevo); también su estado.
  // biome-ignore lint/correctness/useExhaustiveDependencies: se reinicia cuando cambia el conteo
  useEffect(() => setEnCurso(false), [formaciones.length]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: se reinicia cuando cambia el conteo
  useEffect(() => setNombreCert(""), [certificaciones.length]);

  return (
    <MarcoCandidato>
      <PasoCv
        paso="formacion"
        porcentaje={loaderData.porcentaje}
        descripcion="Tu último grado de estudios y los cursos que te ayuden en el puesto."
      >
        {error && <Aviso tono="error">{error}</Aviso>}

        <section className="flex flex-col gap-3" aria-labelledby="titulo-estudios">
          <h2 id="titulo-estudios" className="text-lg font-semibold text-navy">
            Estudios
          </h2>
          {formaciones.map((f) => (
            <Tarjeta
              key={f.id}
              className="flex items-start justify-between gap-3 p-4 transition duration-300 ease-out sm:p-4 starting:-translate-y-2 starting:opacity-0 motion-reduce:transition-none"
            >
              <div className="flex min-w-0 flex-col">
                <p className="font-semibold text-navy">
                  {NOMBRE_GRADO[f.grado]}
                  {f.carrera ? ` · ${f.carrera}` : ""}
                </p>
                <p className="text-ink-soft">{f.escuela}</p>
                <p className="text-sm text-ink-muted">
                  {f.enCurso ? "En curso" : [f.inicio, f.fin].filter(Boolean).join(" – ")}
                </p>
              </div>
              <BotonBorrar tipo="formaciones" id={f.id} nombre={f.escuela} />
            </Tarjeta>
          ))}
          <Tarjeta>
            <Form
              key={formaciones.length}
              {...borradorEstudios.props}
              ref={(f: HTMLFormElement | null) => {
                formEstudios.current = f;
                borradorEstudios.props.ref(f);
              }}
              method="post"
              noValidate
              preventScrollReset
              onInput={() => {
                setPendiente(false);
                borradorEstudios.props.onInput();
              }}
              className="flex flex-col gap-4"
            >
              {estudioAgregado && (
                <Aviso tono="exito">
                  Agregamos <strong>{estudioAgregado}</strong>. ¿Tienes otros estudios? Agrégalos
                  aquí.
                </Aviso>
              )}
              <input type="hidden" name="intencion" value="agregar" />
              <input type="hidden" name="tipo" value="formaciones" />
              <Seleccion
                etiqueta="Grado de estudios"
                name="grado"
                required
                opciones={GRADOS.map((g) => ({ valor: g, texto: NOMBRE_GRADO[g] }))}
                error={campos.grado}
              />
              <Campo
                etiqueta="Escuela"
                name="escuela"
                required
                maxLength={160}
                error={campos.escuela}
              />
              <Campo
                etiqueta="Carrera o especialidad (opcional)"
                name="carrera"
                maxLength={160}
                error={campos.carrera}
              />
              <div className="grid grid-cols-2 gap-4">
                <Campo
                  etiqueta="Año de inicio"
                  name="inicio"
                  inputMode="numeric"
                  maxLength={4}
                  error={campos.inicio}
                />
                {!enCurso && (
                  <Campo
                    etiqueta="Año de fin"
                    name="fin"
                    inputMode="numeric"
                    maxLength={4}
                    error={campos.fin}
                  />
                )}
              </div>
              <Casilla
                etiqueta="Estoy estudiando"
                name="enCurso"
                defaultChecked={enCurso}
                onChange={(evento) => setEnCurso(evento.currentTarget.checked)}
              />
              <Campo
                etiqueta="Cédula profesional (opcional)"
                name="cedula"
                inputMode="numeric"
                maxLength={8}
                error={campos.cedula}
              />
              <EstadoBorrador estado={borradorEstudios.estado} />
              <Boton
                type="submit"
                variante="secundario"
                cargando={enviando && tipoEnviado === "formaciones"}
              >
                Agregar estudios
              </Boton>
            </Form>
          </Tarjeta>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="titulo-cursos">
          <h2 id="titulo-cursos" className="text-lg font-semibold text-navy">
            Cursos y certificaciones <span className="font-normal text-ink-muted">(opcional)</span>
          </h2>
          {certificaciones.map((c) => (
            <Tarjeta
              key={c.id}
              className="flex items-start justify-between gap-3 p-4 transition duration-300 ease-out sm:p-4 starting:-translate-y-2 starting:opacity-0 motion-reduce:transition-none"
            >
              <div className="flex min-w-0 flex-col">
                <p className="font-semibold text-navy">{c.nombre}</p>
                <p className="text-sm text-ink-muted">
                  {[c.emisor, c.anio].filter(Boolean).join(" · ")}
                </p>
              </div>
              <BotonBorrar tipo="certificaciones" id={c.id} nombre={c.nombre} />
            </Tarjeta>
          ))}
          <Tarjeta>
            <Form
              key={certificaciones.length}
              {...borradorCursos.props}
              ref={(f: HTMLFormElement | null) => {
                formCursos.current = f;
                borradorCursos.props.ref(f);
              }}
              method="post"
              noValidate
              preventScrollReset
              onInput={() => {
                setPendiente(false);
                borradorCursos.props.onInput();
              }}
              className="flex flex-col gap-4"
            >
              {cursoAgregado && (
                <Aviso tono="exito">
                  Agregamos <strong>{cursoAgregado}</strong>. ¿Tienes otro curso? Agrégalo aquí.
                </Aviso>
              )}
              <input type="hidden" name="intencion" value="agregar" />
              <input type="hidden" name="tipo" value="certificaciones" />
              {sugeridas.some((s) => !yaTiene.has(s.toLowerCase())) && (
                <div className="flex flex-wrap gap-2">
                  {sugeridas
                    .filter((s) => !yaTiene.has(s.toLowerCase()))
                    .map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setNombreCert(s)}
                        className="min-h-11 rounded-full border border-mist bg-paper-2 px-4 text-navy hover:bg-sky-100"
                      >
                        + {s}
                      </button>
                    ))}
                </div>
              )}
              <Campo
                etiqueta="Nombre del curso o certificación"
                name="nombre"
                maxLength={160}
                value={nombreCert}
                onChange={(evento) => setNombreCert(evento.currentTarget.value)}
                error={campos.nombre}
              />
              <div className="grid grid-cols-[1fr_7rem] gap-4">
                <Campo
                  etiqueta="Quién lo emite"
                  name="emisor"
                  maxLength={160}
                  error={campos.emisor}
                />
                <Campo
                  etiqueta="Año"
                  name="anio"
                  inputMode="numeric"
                  maxLength={4}
                  error={campos.anio}
                />
              </div>
              <EstadoBorrador estado={borradorCursos.estado} />
              <Boton
                type="submit"
                variante="secundario"
                cargando={enviando && tipoEnviado === "certificaciones"}
              >
                Agregar curso
              </Boton>
            </Form>
          </Tarjeta>
        </section>

        {pendiente && (
          <Aviso tono="atencion">
            Escribiste algo pero no lo agregaste. Toca <strong>Agregar</strong> para guardarlo, o
            borra lo que escribiste para seguir.
          </Aviso>
        )}
        <Link
          to={rutaSiguiente("formacion")}
          className={clasesBoton("principal", true)}
          onClick={(evento) => {
            // Que no se pierda lo que escribió sin tocar "Agregar".
            const conDatos = [formEstudios.current, formCursos.current].find((f) => tieneDatos(f));
            if (conDatos) {
              evento.preventDefault();
              setPendiente(true);
              conDatos.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }}
        >
          Seguir
        </Link>
      </PasoCv>
    </MarcoCandidato>
  );
}
