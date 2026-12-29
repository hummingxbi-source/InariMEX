import { esquemaCertificacion, esquemaFormacion, GRADOS } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton, Tarjeta } from "@inarimex/ui";
import { useCallback, useEffect, useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { validar, verificarOrigen } from "../../../server/nucleo";
import { AvisoBorrador } from "../../features/cv/AvisoBorrador";
import { tieneDatos, useAgregado } from "../../features/cv/agregados";
import { guardarConBorrador } from "../../features/cv/guardarConBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { Seleccion } from "../../features/cv/Seleccion";
import { CERTIFICACIONES_SUGERIDAS, ejemplosDe, NOMBRE_GRADO } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import { AvisoZorro } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-formacion";
import {
  cuentaDelBorrador,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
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
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data(
    {
      cuenta: await cuentaDelBorrador({ usuario }),
      porcentaje: calcularProgreso(cv).porcentaje,
      pasosHechos: calcularProgreso(cv).pasos,
      formaciones: cv.formaciones,
      certificaciones: cv.certificaciones,
      sugeridas: cv.sector ? CERTIFICACIONES_SUGERIDAS[cv.sector] : [],
      ejemploCurso: ejemplosDe(cv.sector).curso,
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
    await procesarRenglon(
      await request.formData(),
      id,
      servicio,
      (datos, tipo) =>
        tipo === "certificaciones"
          ? servicio.agregarCertificacion(id, validar(esquemaCertificacion, datos))
          : servicio.agregarFormacion(id, validar(esquemaFormacion, datos)),
      ["formaciones", "certificaciones"],
    );
    return redirect(new URL(request.url).pathname, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export function clientAction({ request, serverAction }: Route.ClientActionArgs) {
  return guardarConBorrador(request, serverAction);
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
  const campos = actionData?.campos ?? {};
  const [enCurso, setEnCurso] = useState(false);
  const [nombreCert, setNombreCert] = useState("");
  const yaTiene = new Set(certificaciones.map((c) => c.nombre.toLowerCase()));
  const [pendiente, setPendiente] = useState(false);
  const claveEstudios = `${loaderData.cuenta}:estudios`;
  const claveCursos = `${loaderData.cuenta}:cursos`;
  const estudios = useBorrador(claveEstudios, actionData);
  const cursos = useBorrador(claveCursos, actionData);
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
    <MarcoCandidato amplio>
      <PasoCv
        paso="formacion"
        porcentaje={loaderData.porcentaje}
        pasosHechos={loaderData.pasosHechos}
        descripcion="Ahora tus estudios: tu último grado y los cursos que te ayuden en el puesto."
      >
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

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
              {...estudios.props}
              method="post"
              noValidate
              preventScrollReset
              onInput={() => {
                setPendiente(false);
                estudios.props.onInput();
              }}
              className="flex flex-col gap-4"
            >
              {estudioAgregado && (
                <AvisoZorro>
                  ¡Listo! Ya agregué <strong>{estudioAgregado}</strong>. ¿Tienes otros estudios?
                  Agrégalos aquí.
                </AvisoZorro>
              )}
              <input type="hidden" name="intencion" value="agregar" />
              <input type="hidden" name="tipo" value="formaciones" />
              <AvisoBorrador clave={claveEstudios} borrador={estudios} />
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
              {...cursos.props}
              method="post"
              noValidate
              preventScrollReset
              onInput={() => {
                setPendiente(false);
                cursos.props.onInput();
              }}
              className="flex flex-col gap-4"
            >
              {cursoAgregado && (
                <AvisoZorro>
                  ¡Listo! Ya agregué <strong>{cursoAgregado}</strong>. ¿Tienes otro curso? Agrégalo
                  aquí.
                </AvisoZorro>
              )}
              <input type="hidden" name="intencion" value="agregar" />
              <input type="hidden" name="tipo" value="certificaciones" />
              <AvisoBorrador clave={claveCursos} borrador={cursos} />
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
                placeholder={loaderData.ejemploCurso}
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
            const conDatos = [estudios.formulario, cursos.formulario].find((f) => tieneDatos(f));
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
