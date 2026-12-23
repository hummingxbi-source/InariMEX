import {
  esquemaLlamada,
  esquemaResolucion,
  esquemaRevision69b,
  esquemaSeguridad,
} from "@inarimex/esquemas";
import { Aviso, Boton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeReportes, servicioDeVerificaciones } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { Reportes } from "../../features/admin/Reportes";
import { Revisiones } from "../../features/admin/Revisiones";
import { Seguridad } from "../../features/admin/Seguridad";
import {
  fechaHora,
  LISTA_69B_SAT,
  NOMBRE_ESTADO,
  NOMBRE_REVISION,
  NOMBRE_SEGURIDAD,
  nombreAnotacion,
  SITUACION_69B,
} from "../../features/admin/textos";
import { NOMBRE_SECTOR } from "../../features/cv/textos";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Opciones } from "../../features/formularios/Opciones";
import type { Route } from "./+types/empresa";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
  idDeRuta,
} from "./acceso.server";

// Expediente de una empresa: sus datos, qué revisar y la decisión (EMPRESA-CIERRE 2.1).

export function meta({ data }: Route.MetaArgs) {
  return [
    { title: `${data?.expediente.empresa.nombre ?? "Empresa"} · InariMex` },
    { name: "robots", content: "noindex" },
  ];
}

export const headers = encabezadosPrivados;

// También después de un error: si la empresa cambió sus datos, hay que ver los nuevos para decidir.
export const shouldRevalidate = () => true;

const HECHO: Record<string, string> = {
  resuelta: "Guardé tu decisión. No quedan documentos personales por borrar.",
  correccion: "Guardé tu decisión. La empresa ya puede ver qué corregir.",
  llamada: "Anoté la llamada.",
  normal: "La empresa ya está activa otra vez. Le avisé.",
  pausada: "Pausé la empresa y le avisé del motivo.",
  suspendida: "Suspendí la empresa y le avisé del motivo.",
  lista: "Anoté tu revisión. Te aviso otra vez solo si cambia su situación.",
  borrado: "Listo, ya no quedan documentos personales por borrar.",
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  const busqueda = new URL(request.url).searchParams;
  try {
    const id = idDeRuta(params);
    const [expediente, reportes] = await Promise.all([
      servicioDeVerificaciones(sesion, env).expediente(id, busqueda.get("revisar")),
      servicioDeReportes(sesion, env).deEmpresa(id),
    ]);
    return data(
      { expediente, reportes, hecho: HECHO[busqueda.get("hecho") ?? ""] ?? null },
      { headers: encabezados },
    );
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
    const servicio = servicioDeVerificaciones(acceso.sesion, env);
    const formulario = datosDeFormulario(await request.formData());
    intento = String(formulario.intento ?? "");
    const listo = (hecho: string) =>
      redirect(`/admin/empresas/${id}?hecho=${hecho}`, { headers: acceso.encabezados });

    if (intento === "resolver") {
      const decision = validar(esquemaResolucion, formulario);
      const { borrado } = await servicio.resolver(id, decision);
      if (decision.resultado === "correccion_pedida") return listo("correccion");
      // Si el borrado falló, la página lo avisa y deja reintentar.
      return listo(borrado ? "resuelta" : "");
    }
    if (intento === "llamada") {
      await servicio.anotarLlamada(id, validar(esquemaLlamada, formulario));
      return listo("llamada");
    }
    if (intento === "seguridad") {
      const cambio = validar(esquemaSeguridad, formulario);
      await servicio.cambiarSeguridad(id, cambio);
      return listo(cambio.estado);
    }
    if (intento === "lista") {
      await servicio.revisar69b(id, validar(esquemaRevision69b, formulario));
      return listo("lista");
    }
    if (intento === "borrar") {
      await servicio.borrarDocumentos(id);
      return listo("borrado");
    }
    throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    return data({ ...r.data, intento }, r.init ?? undefined);
  }
}

function Datos({ filas }: { filas: [string, string | null | undefined][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {filas
        .filter(([, valor]) => valor)
        .map(([nombre, valor]) => (
          <div key={nombre} className="min-w-0">
            <dt className="text-sm text-ink-muted">{nombre}</dt>
            <dd className="font-medium break-words text-navy">{valor}</dd>
          </div>
        ))}
    </dl>
  );
}

function VerDocumento({ a, children }: { a: string; children: string }) {
  return (
    <a
      href={a}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4"
    >
      {children}
    </a>
  );
}

const ESTADO_PARTE: Record<string, string> = {
  pendiente: "Por revisar",
  verificado: "Aprobado",
  verificada: "Aprobada",
  rechazado: "Rechazado",
  rechazada: "Rechazada",
};

export default function ExpedienteEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const { expediente, reportes, hecho } = loaderData;
  const { empresa, rfcs, sucursales, responsables, historial, identidad, porRevisar } = expediente;
  const navegacion = useNavigation();
  const enCurso = navegacion.state !== "idle" ? navegacion.formData?.get("intento") : null;
  const errores = (intento: string) => (actionData?.intento === intento ? actionData : undefined);
  const deDecision = errores("resolver");
  const deLlamada = errores("llamada");
  const deLista = errores("lista");
  const { sinRevisar, corte } = expediente.lista69b;
  const documento = (cual: string) => `/admin/empresas/${empresa.id}/documento/${cual}`;

  /** De qué sucursal o RFC habla una anotación. Vacío si es de la empresa completa. */
  const deParte = (id: string | null) => {
    const sucursal = sucursales.find((s) => s.id === id);
    const de = sucursal
      ? `Sucursal ${sucursal.nombre ?? sucursal.domicilio ?? ""}`.trim()
      : rfcs.find((r) => r.id === id)?.rfc;
    return de ? ` · ${de}` : "";
  };

  const parte =
    porRevisar?.tipo === "rfc"
      ? rfcs.find((r) => r.id === porRevisar.id)?.rfc
      : porRevisar?.tipo === "sucursal"
        ? sucursales.find((s) => s.id === porRevisar.id)?.domicilio
        : null;

  return (
    <MarcoAdmin
      titulo={empresa.nombre}
      detalle={`${NOMBRE_SECTOR[empresa.sector]} · ${NOMBRE_ESTADO[empresa.estado]}${empresa.seguridad === "normal" ? "" : ` · ${NOMBRE_SEGURIDAD[empresa.seguridad]}`}`}
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {hecho && !actionData && <Aviso tono="exito">{hecho}</Aviso>}
      {expediente.documentosPorBorrar && (
        <Form method="post" className="flex flex-col items-start gap-3">
          <Aviso tono="error">
            {errores("borrar")?.error ??
              "Tu decisión ya quedó, pero no pude borrar los documentos personales."}
          </Aviso>
          <input type="hidden" name="intento" value="borrar" />
          <Boton type="submit" cargando={enCurso === "borrar"}>
            Borrar documentos
          </Boton>
        </Form>
      )}

      {sinRevisar.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Apareció en la lista 69-B</h2>
          <Aviso tono="error">
            <ul>
              {sinRevisar.map((c) => (
                <li key={c.rfc}>{`${c.rfc} está como ${SITUACION_69B[c.situacion]}.`}</li>
              ))}
            </ul>
          </Aviso>
          <p className="text-ink-soft">
            {`Son datos del SAT${corte ? ` al ${corte}` : ""}. La empresa sigue activa hasta que tú decidas. `}
            <a
              href={LISTA_69B_SAT}
              target="_blank"
              rel="noreferrer"
              className="text-sky-600 underline underline-offset-4"
            >
              Ver la lista del SAT
            </a>
          </p>
          <Form method="post" noValidate className="flex flex-col items-start gap-5 [&>*]:w-full">
            {deLista?.error && !deLista.campos?.nota && <Aviso tono="error">{deLista.error}</Aviso>}
            <input type="hidden" name="intento" value="lista" />
            <AreaTexto
              etiqueta="Qué revisaste y qué decidiste"
              ayuda="Es una nota interna. La empresa no la ve."
              name="nota"
              rows={2}
              maximo={500}
              error={deLista?.campos?.nota}
            />
            <Boton type="submit" variante="contorno" cargando={enCurso === "lista"}>
              Marcar como revisada
            </Boton>
          </Form>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Datos de la empresa</h2>
        <Tarjeta>
          <div className="flex flex-col gap-6">
            {(empresa.marca || empresa.descripcion) && (
              <Datos
                filas={[
                  ["Es parte de", [empresa.marca, empresa.sede].filter(Boolean).join(", ")],
                  ["Descripción", empresa.descripcion],
                ]}
              />
            )}
            {rfcs.map((r) => (
              <div key={r.id} className="flex flex-col gap-2">
                <Datos
                  filas={[
                    ["RFC", `${r.rfc} · ${ESTADO_PARTE[r.estado]}`],
                    ["Razón social", r.razonSocial],
                    ["Tipo", r.persona === "fisica" ? "Persona física" : "Persona moral"],
                    ["Código postal fiscal", r.cpFiscal],
                  ]}
                />
                {r.conConstancia && (
                  <VerDocumento a={documento(r.id)}>Ver la constancia fiscal</VerDocumento>
                )}
              </div>
            ))}
            {sucursales.map((s) => (
              <Datos
                key={s.id}
                filas={[
                  [
                    `Sucursal${s.nombre ? ` ${s.nombre}` : ""}`,
                    [s.domicilio, s.municipio, s.cp].filter(Boolean).join(", ") || "Sin domicilio",
                  ],
                  ["Estado", ESTADO_PARTE[s.estado]],
                ]}
              />
            ))}
          </div>
        </Tarjeta>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Quién la registró</h2>
        <Tarjeta>
          <div className="flex flex-col gap-3">
            {responsables.map((r) => (
              <Datos
                key={`${r.nombre}-${r.celular}`}
                filas={[
                  ["Nombre", r.nombre],
                  ["Puesto", r.puesto],
                  ["Celular", r.celular],
                ]}
              />
            ))}
            {identidad.dominio && <Datos filas={[["Correo propio", `@${identidad.dominio}`]]} />}
            <div className="flex flex-wrap gap-x-6">
              {identidad.frente && (
                <VerDocumento a={documento("frente")}>Ver la INE por el frente</VerDocumento>
              )}
              {identidad.reverso && (
                <VerDocumento a={documento("reverso")}>Ver la INE por atrás</VerDocumento>
              )}
            </div>
          </div>
        </Tarjeta>
      </section>

      {porRevisar && (
        <>
          <Revisiones expediente={expediente} />

          <details className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6">
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
              Anotar una llamada
            </summary>
            <Form
              key={historial[0]?.id}
              method="post"
              noValidate
              className="mt-4 flex flex-col items-start gap-5 [&>*]:w-full"
            >
              {deLlamada?.error && !deLlamada.campos?.resultado && !deLlamada.campos?.nota && (
                <Aviso tono="error">{deLlamada.error}</Aviso>
              )}
              <input type="hidden" name="intento" value="llamada" />
              <Opciones
                leyenda="¿La empresa conoce a esta persona?"
                nombre="resultado"
                opciones={[
                  { valor: "aprobada", texto: "Sí, la conoce" },
                  { valor: "rechazada", texto: "No se confirmó" },
                ]}
                marcadas={[]}
                error={deLlamada?.campos?.resultado}
              />
              <AreaTexto
                etiqueta="A qué número llamaste y con quién hablaste"
                ayuda="Es una nota interna. La empresa no la ve."
                name="nota"
                rows={2}
                maximo={500}
                error={deLlamada?.campos?.nota}
              />
              <Boton type="submit" variante="contorno" cargando={enCurso === "llamada"}>
                Guardar la llamada
              </Boton>
            </Form>
          </details>

          <section className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">Tu decisión</h2>
            <Form
              key={`${porRevisar.id}-${porRevisar.version}`}
              method="post"
              noValidate
              className="flex flex-col gap-5"
            >
              {deDecision?.error && !deDecision.campos?.resultado && !deDecision.campos?.nota && (
                <Aviso tono="error">{deDecision.error}</Aviso>
              )}
              <p className="text-ink-soft">
                {NOMBRE_REVISION[porRevisar.tipo]}
                {parte && `: ${parte}`}
                {expediente.pendientes > 1 &&
                  `. Después quedan ${expediente.pendientes - 1} por revisar de esta empresa`}
              </p>
              <input type="hidden" name="intento" value="resolver" />
              <input type="hidden" name="tipo" value={porRevisar.tipo} />
              <input type="hidden" name="id" value={porRevisar.id} />
              <input type="hidden" name="version" value={porRevisar.version} />
              <Opciones
                leyenda="Elige una"
                nombre="resultado"
                opciones={[
                  {
                    valor: "aprobada",
                    texto: "Aprobar",
                    detalle:
                      porRevisar.tipo === "organizacion"
                        ? "Queda verificada con su RFC y sus sucursales"
                        : "La empresa ya la puede usar",
                  },
                  ...(porRevisar.tipo === "organizacion"
                    ? [
                        {
                          valor: "correccion_pedida",
                          texto: "Pedir corrección",
                          detalle: "Conserva lo que capturó y lo vuelve a mandar",
                        },
                      ]
                    : []),
                  {
                    valor: "rechazada",
                    texto: "Rechazar",
                    detalle:
                      porRevisar.tipo === "organizacion"
                        ? "Puede volver a solicitar en 30 días"
                        : "La empresa sigue verificada con lo demás",
                  },
                ]}
                marcadas={[]}
                error={deDecision?.campos?.resultado}
              />
              <AreaTexto
                etiqueta="Motivo"
                ayuda="Obligatorio si pides corrección o rechazas. La empresa lo va a leer."
                name="nota"
                rows={3}
                maximo={500}
                error={deDecision?.campos?.nota}
              />
              <Boton type="submit" cargando={enCurso === "resolver"}>
                Guardar decisión
              </Boton>
            </Form>
          </section>
        </>
      )}

      <Reportes lista={reportes} />

      <Seguridad
        estado={empresa.seguridad}
        eventos={expediente.eventosSeguridad}
        errores={errores("seguridad")}
        guardando={enCurso === "seguridad"}
      />

      {historial.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Historial</h2>
          <ul className="flex flex-col divide-y divide-mist">
            {historial.map((h) => (
              <li key={h.id} className="py-3">
                <p className="font-medium text-navy">
                  {nombreAnotacion(h.tipo, h.resultado)}
                  {deParte(h.parteId)}
                </p>
                {h.nota && <p className="break-words text-ink-soft">{h.nota}</p>}
                <p className="text-sm text-ink-muted">{fechaHora(h.fecha)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        to={`/admin/bitacora?sobre=${empresa.id}`}
        className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
      >
        Ver su actividad en la bitácora
      </Link>
    </MarcoAdmin>
  );
}
