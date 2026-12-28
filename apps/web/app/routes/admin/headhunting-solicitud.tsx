import {
  esquemaMoverHeadhunting,
  esquemaNotaHeadhunting,
  esquemaPersonaDeTerna,
  esquemaQuitarDeTerna,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Tarjeta } from "@inarimex/ui";
import type { ReactNode } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeHeadhunting } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { fechaHora, NOMBRE_HEADHUNTING } from "../../features/admin/textos";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Opciones } from "../../features/formularios/Opciones";
import { NOMBRE_SECTOR } from "../../features/vacantes/textos";
import type { Route } from "./+types/headhunting-solicitud";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
  idDeRuta,
} from "./acceso.server";

// RF-71, RF-72 · Una solicitud de headhunting: qué pidieron, en qué va, su terna y sus notas.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Solicitud de headhunting · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export const shouldRevalidate = () => true;

const HECHO: Record<string, string> = {
  en_busqueda: "Listo, está en búsqueda. Le avisé a la empresa.",
  terna_lista: "Listo, mandé la terna y le avisé a la empresa.",
  cerrada: "Cerré la solicitud y le avisé a la empresa.",
  cancelada: "Cancelé la solicitud y le mandé el motivo a la empresa.",
  nota: "Guardé la nota.",
  puesta: "La agregué a la terna. La empresa todavía no la ve.",
  quitada: "La quité de la terna.",
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const solicitud = await servicioDeHeadhunting(sesion, env).ver(idDeRuta(params));
    const hecho = HECHO[new URL(request.url).searchParams.get("hecho") ?? ""] ?? null;
    return data({ solicitud, hecho }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  let intento = "";
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const id = idDeRuta(params);
    const servicio = servicioDeHeadhunting(acceso.sesion, env);
    const formulario = datosDeFormulario(await request.formData());
    intento = String(formulario.intento ?? "");
    const listo = (hecho: string) =>
      redirect(`/admin/headhunting/${id}?hecho=${hecho}`, { headers: acceso.encabezados });

    if (intento === "nota") {
      await servicio.anotar(id, validar(esquemaNotaHeadhunting, formulario).nota);
      return listo("nota");
    }
    if (intento === "poner") {
      await servicio.ponerEnTerna(id, validar(esquemaPersonaDeTerna, formulario));
      return listo("puesta");
    }
    if (intento === "quitar") {
      await servicio.quitarDeTerna(id, validar(esquemaQuitarDeTerna, formulario).posicion);
      return listo("quitada");
    }
    if (intento === "mover") {
      const datos = validar(esquemaMoverHeadhunting, formulario);
      await servicio.mover(id, datos);
      return listo(datos.a);
    }
    throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    return data({ ...r.data, intento }, r.init ?? undefined);
  }
}

const ENLACE =
  "inline-flex min-h-11 items-center break-words text-sky-600 underline underline-offset-4";
const pesos = (n: number) => `$${n.toLocaleString("es-MX")}`;

function sueldo(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return `${pesos(min)} a ${pesos(max)} al mes`;
  if (min !== null) return `Desde ${pesos(min)} al mes`;
  return max === null ? null : `Hasta ${pesos(max)} al mes`;
}

const RESPUESTA = {
  interesa: "A la empresa le interesa",
  no_interesa: "A la empresa no le interesa",
} as const;

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-ink-muted">{nombre}</dt>
      <dd className="break-words text-navy">{children}</dd>
    </div>
  );
}

function Plegado({
  titulo,
  abierto,
  children,
}: {
  titulo: string;
  abierto: boolean;
  children: ReactNode;
}) {
  return (
    <details open={abierto} className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6">
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
        {titulo}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export default function SolicitudDeHeadhunting({ loaderData, actionData }: Route.ComponentProps) {
  const { solicitud: s, hecho } = loaderData;
  const enCurso = useNavigation().formData;
  const moviendo = (a: string) => enCurso?.get("intento") === "mover" && enCurso.get("a") === a;
  const campos = actionData?.campos ?? {};
  const general = actionData?.error && Object.keys(campos).every((c) => c === "formulario");
  const abierta = s.estado === "en_busqueda" || s.estado === "terna_lista";
  const ofrecido = sueldo(s.sueldoMin, s.sueldoMax);

  return (
    <MarcoAdmin
      titulo={s.puesto}
      detalle={`Headhunting · ${NOMBRE_HEADHUNTING[s.estado]}`}
      regresar={{ a: "/admin/headhunting", texto: "Headhunting" }}
    >
      {hecho && !actionData && <Aviso tono="exito">{hecho}</Aviso>}
      {general && <Aviso tono="error">{actionData.error}</Aviso>}
      <Tarjeta>
        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-sm text-ink-muted">Qué buscan</h2>
            <p className="break-words whitespace-pre-wrap text-navy">{s.detalles}</p>
          </div>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Dato nombre="Empresa">
              <Link to={`/admin/empresas/${s.empresa.id}`} className={ENLACE}>
                {s.empresa.nombre}
              </Link>
            </Dato>
            <Dato nombre="Sucursal">
              {[s.sucursal, s.municipio].filter(Boolean).join(" · ") || "Sin nombre"}
            </Dato>
            <Dato nombre="Sector">{NOMBRE_SECTOR[s.sector]}</Dato>
            <Dato nombre="Plazas">{s.plazas}</Dato>
            {ofrecido && <Dato nombre="Sueldo">{ofrecido}</Dato>}
            <Dato nombre="La pidió">
              {s.pidio ? (
                <Link to={`/admin/usuarios/${s.pidio.id}`} className={ENLACE}>
                  {s.pidio.nombre ?? "Sin nombre"}
                </Link>
              ) : (
                "Alguien que ya borró su cuenta"
              )}
              <span className="block text-sm text-ink-muted">{fechaHora(s.creadoEn)}</span>
            </Dato>
          </dl>
        </div>
      </Tarjeta>

      {!abierta && (
        <Form method="post" className="flex flex-col items-start gap-3">
          <input type="hidden" name="intento" value="mover" />
          <input type="hidden" name="de" value={s.estado} />
          <input type="hidden" name="a" value="en_busqueda" />
          <Boton
            type="submit"
            variante={s.estado === "recibida" ? "principal" : "contorno"}
            cargando={moviendo("en_busqueda")}
          >
            {s.estado === "recibida" ? "Empezar la búsqueda" : "Volver a buscar"}
          </Boton>
          <p className="text-ink-soft">Le aviso por correo a la empresa.</p>
        </Form>
      )}

      {(abierta || s.terna.length > 0) && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Terna</h2>
          {s.terna.length === 0 ? (
            <p className="text-ink-soft">Agrega de 1 a 3 personas para presentarlas.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {s.terna.map((p) => (
                <li
                  key={p.posicion}
                  className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
                >
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold break-words text-navy">{p.nombre}</h3>
                    <p className="break-words whitespace-pre-wrap text-ink-soft">{p.resumen}</p>
                    {p.respuesta ? (
                      <p className="mt-1 font-medium text-navy">{RESPUESTA[p.respuesta]}</p>
                    ) : (
                      s.estado === "terna_lista" && (
                        <p className="mt-1 text-ink-muted">La empresa todavía no contesta</p>
                      )
                    )}
                    {p.candidatoId && (
                      <Link to={`/admin/usuarios/${p.candidatoId}`} className={ENLACE}>
                        Ver su cuenta
                      </Link>
                    )}
                  </div>
                  {s.estado === "en_busqueda" && (
                    <Form method="post">
                      <input type="hidden" name="intento" value="quitar" />
                      <input type="hidden" name="posicion" value={p.posicion} />
                      <Boton
                        type="submit"
                        variante="contorno"
                        aria-label={`Quitar a ${p.nombre}`}
                        cargando={
                          enCurso?.get("intento") === "quitar" &&
                          enCurso.get("posicion") === String(p.posicion)
                        }
                      >
                        Quitar
                      </Boton>
                    </Form>
                  )}
                </li>
              ))}
            </ul>
          )}

          {s.estado === "en_busqueda" && s.terna.length < 3 && (
            <Plegado
              key={s.terna.length}
              titulo="Agregar a una persona"
              abierto={actionData?.intento === "poner"}
            >
              <Form
                method="post"
                noValidate
                className="flex flex-col items-start gap-5 [&>*]:w-full"
              >
                <input type="hidden" name="intento" value="poner" />
                <Campo etiqueta="Nombre" name="nombre" maxLength={120} error={campos.nombre} />
                <AreaTexto
                  etiqueta="Por qué la presentas"
                  ayuda="Lo lee la empresa. No pongas su celular ni su correo."
                  name="resumen"
                  rows={4}
                  maximo={2000}
                  error={campos.resumen}
                />
                <Campo
                  etiqueta="Su correo en InariMex (opcional)"
                  ayuda="Solo si tiene cuenta. La empresa no lo ve."
                  type="email"
                  name="correo"
                  autoComplete="off"
                  error={campos.correo}
                />
                <Opciones
                  leyenda="Su permiso"
                  nombre="deAcuerdo"
                  tipo="checkbox"
                  opciones={[
                    { valor: "on", texto: "Esta persona está de acuerdo en que la presentemos" },
                  ]}
                  marcadas={[]}
                  error={campos.deAcuerdo}
                />
                <Boton
                  type="submit"
                  variante="contorno"
                  cargando={enCurso?.get("intento") === "poner"}
                >
                  Agregar a la terna
                </Boton>
              </Form>
            </Plegado>
          )}

          {abierta && s.terna.length > 0 && (
            <Form method="post" className="flex flex-col items-start gap-3">
              <input type="hidden" name="intento" value="mover" />
              <input type="hidden" name="de" value={s.estado} />
              {s.estado === "en_busqueda" ? (
                <>
                  <input type="hidden" name="a" value="terna_lista" />
                  <Boton type="submit" cargando={moviendo("terna_lista")}>
                    Mandar la terna
                  </Boton>
                  <p className="text-ink-soft">
                    Le aviso por correo a la empresa. Una vez enviada, ya no se cambia.
                  </p>
                </>
              ) : (
                <>
                  <input type="hidden" name="a" value="en_busqueda" />
                  <Boton type="submit" variante="contorno" cargando={moviendo("en_busqueda")}>
                    Buscar a más personas
                  </Boton>
                  <p className="text-ink-soft">
                    La empresa deja de ver esta terna hasta que mandes la siguiente.
                  </p>
                </>
              )}
            </Form>
          )}
        </section>
      )}

      {s.estado === "recibida" && (
        <Plegado titulo="No la vamos a tomar" abierto={!!campos.mensaje}>
          <Form method="post" noValidate className="flex flex-col items-start gap-5 [&>*]:w-full">
            <input type="hidden" name="intento" value="mover" />
            <input type="hidden" name="de" value={s.estado} />
            <input type="hidden" name="a" value="cancelada" />
            <AreaTexto
              etiqueta="Motivo"
              ayuda="Le llega por correo a la empresa."
              name="mensaje"
              rows={3}
              maximo={500}
              error={campos.mensaje}
            />
            <Boton type="submit" variante="contorno" cargando={moviendo("cancelada")}>
              Cancelar la solicitud
            </Boton>
          </Form>
        </Plegado>
      )}

      {abierta && (
        <Plegado titulo="Cerrar la solicitud" abierto={!!campos.resultado}>
          <Form method="post" noValidate className="flex flex-col items-start gap-5 [&>*]:w-full">
            <input type="hidden" name="intento" value="mover" />
            <input type="hidden" name="de" value={s.estado} />
            <input type="hidden" name="a" value="cerrada" />
            <Opciones
              leyenda="Cómo terminó"
              nombre="resultado"
              opciones={[
                { valor: "ganada", texto: "Se contrató", detalle: "A alguien que presentamos" },
                { valor: "perdida", texto: "No se cubrió", detalle: "O la cubrieron por su lado" },
              ]}
              marcadas={[]}
              error={campos.resultado}
            />
            <AreaTexto
              etiqueta="Nota interna (opcional)"
              ayuda="Solo la ven los administradores."
              name="nota"
              rows={2}
              maximo={500}
            />
            <AreaTexto
              etiqueta="Mensaje para la empresa (opcional)"
              ayuda="Le llega por correo."
              name="mensaje"
              rows={2}
              maximo={500}
            />
            <Boton type="submit" variante="contorno" cargando={moviendo("cerrada")}>
              Cerrar la solicitud
            </Boton>
          </Form>
        </Plegado>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Notas y cambios</h2>
        <Form
          key={s.seguimiento[0]?.id ?? 0}
          method="post"
          noValidate
          className="flex flex-col items-start gap-3 [&>*]:w-full"
        >
          <input type="hidden" name="intento" value="nota" />
          <AreaTexto
            etiqueta="Nota nueva"
            ayuda="Solo la ven los administradores."
            name="nota"
            rows={2}
            maximo={500}
            error={actionData?.intento === "nota" ? campos.nota : undefined}
          />
          <Boton type="submit" variante="contorno" cargando={enCurso?.get("intento") === "nota"}>
            Guardar la nota
          </Boton>
        </Form>
        {s.seguimiento.length > 0 && (
          <ol className="flex flex-col divide-y divide-mist">
            {s.seguimiento.map((x) => (
              <li key={x.id} className="flex flex-col gap-1 py-3">
                {x.estado && (
                  <p className="font-medium text-navy">
                    {NOMBRE_HEADHUNTING[x.estado]}
                    {x.resultado && (x.resultado === "ganada" ? ": se contrató" : ": no se cubrió")}
                  </p>
                )}
                {x.nota && (
                  <p className="break-words whitespace-pre-wrap text-ink-soft">{x.nota}</p>
                )}
                {x.mensaje && (
                  <p className="break-words whitespace-pre-wrap text-ink-soft">
                    {`Se le escribió a la empresa: ${x.mensaje}`}
                  </p>
                )}
                <p className="text-sm text-ink-muted">
                  {`${x.autor ?? "Sin nombre"} · ${fechaHora(x.fecha)}`}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </MarcoAdmin>
  );
}
