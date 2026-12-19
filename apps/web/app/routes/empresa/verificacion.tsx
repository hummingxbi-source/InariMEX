import { esquemaDatosFiscales, esquemaDomicilio } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, clasesBoton, IconoFlecha, Tarjeta } from "@inarimex/ui";
import type { ReactNode } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion, TAMANO_MAXIMO_CONSTANCIA } from "../../../server/dominios/empresa";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { CamposDomicilio } from "../../features/registro-empresa/CamposDomicilio";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { SubirConstancia } from "../../features/registro-empresa/SubirConstancia";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/verificacion";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-95 · Datos de verificación en una sola pantalla: constancia, RFC y domicilio. La misma ruta
// enseña en qué va la revisión (EMPRESA-CIERRE 3.1). Solo el dueño de la cuenta la abre.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Verifica tu empresa · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeVerificacion(sesion, env).expediente(usuario.id);
    return data(
      {
        empresa: e.empresa.nombreComercial,
        estado: e.empresa.estadoVerificacion,
        editable: e.editable,
        varios: e.varios,
        motivo: e.motivo,
        puedeReintentarEl: e.puedeReintentarEl,
        // Sin la ruta del archivo: al navegador solo le llega si ya hay uno.
        fiscales: {
          rfc: e.rfc?.rfc ?? "",
          razonSocial: e.rfc?.razonSocial ?? "",
          cpFiscal: e.rfc?.cpFiscal ?? "",
          conConstancia: Boolean(e.rfc?.constanciaRuta),
        },
        locales: e.locales.map((l) => ({
          id: l.id,
          nombreCorto: l.nombreCorto,
          domicilio: l.domicilio ?? "",
          municipio: l.municipio ?? "",
          cp: l.cp ?? "",
          estado: l.estadoVerificacion,
        })),
      },
      { headers: encabezados },
    );
  } catch (error) {
    errorDeCarga(error, encabezados);
  }
}

/** Junta los errores de los dos bloques para enseñarlos de una vez. */
function leerCaptura(formulario: Record<string, string>, parcial: boolean) {
  const campos: Record<string, string> = {};
  const leer = <T,>(fn: () => T): T | null => {
    try {
      return fn();
    } catch (error) {
      if (!(error instanceof EntradaInvalida)) throw error;
      Object.assign(campos, error.campos);
      return null;
    }
  };
  const escribio = (...claves: string[]) => claves.some((c) => formulario[c]?.trim());

  // Al guardar un avance, un bloque que ni se empezó no estorba.
  const fiscales =
    parcial && !escribio("rfc", "razonSocial", "cpFiscal")
      ? null
      : leer(() => validar(esquemaDatosFiscales, formulario));
  const domicilio =
    !("domicilio" in formulario) || (parcial && !escribio("domicilio", "cp"))
      ? null
      : leer(() => validar(esquemaDomicilio, formulario));
  if (Object.keys(campos).length > 0) throw new EntradaInvalida(campos);
  return { fiscales, domicilio };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;

    // Corta antes de leer el cuerpo si anuncia ser demasiado grande (margen para el formulario).
    const largo = Number(request.headers.get("Content-Length") ?? "0");
    const pesado = { constancia: "El archivo pesa más de 10 MB. Sube uno más ligero." };
    if (largo > TAMANO_MAXIMO_CONSTANCIA + 64 * 1024) throw new EntradaInvalida(pesado);

    const formulario = await request.formData();
    const enviar = formulario.get("intento") === "enviar";
    const { fiscales, domicilio } = leerCaptura(datosDeFormulario(formulario), !enviar);
    const archivo = formulario.get("constancia");
    const conArchivo = archivo instanceof Blob && archivo.size > 0;
    if (conArchivo && archivo.size > TAMANO_MAXIMO_CONSTANCIA) throw new EntradaInvalida(pesado);
    const constancia = conArchivo ? new Uint8Array(await archivo.arrayBuffer()) : null;

    const servicio = servicioDeVerificacion(acceso.sesion, env);
    if (enviar && fiscales) {
      await servicio.enviar(acceso.usuario.id, { fiscales, domicilio, constancia });
      return redirect("/empresa/verificacion", { headers: encabezados });
    }
    const { locales } = await servicio.guardar(acceso.usuario.id, {
      fiscales,
      domicilio,
      constancia,
    });
    if (formulario.get("intento") === "varios" && locales[0]) {
      return redirect(`/empresa/locales/${locales[0].id}`, { headers: encabezados });
    }
    return redirect("/empresa?avance=guardado", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

type Datos = Route.ComponentProps["loaderData"];

const fechaLarga = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Mexico_City",
  });

function Bloque({
  titulo,
  texto,
  children,
}: {
  titulo: string;
  texto: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t border-mist pt-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-navy">{titulo}</h2>
        <p className="text-ink-soft">{texto}</p>
      </div>
      {children}
    </section>
  );
}

function ListaLocales({ d, agregar }: { d: Datos; agregar: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-mist rounded-tarjeta border border-mist bg-paper-2">
        {d.locales.map((l) => {
          const completo = Boolean(l.domicilio && l.cp && l.nombreCorto);
          return (
            <li key={l.id}>
              <Link
                to={`/empresa/locales/${l.id}`}
                className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-sky-100"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold text-navy">{l.nombreCorto ?? "Primer local"}</span>
                  <span
                    className={
                      completo ? "truncate text-sm text-ink-muted" : "text-sm text-orange-texto"
                    }
                  >
                    {completo ? `${l.domicilio}, ${l.municipio}` : "Falta completar sus datos"}
                  </span>
                </span>
                <IconoFlecha tamano={18} className="shrink-0 text-sky-600" />
              </Link>
            </li>
          );
        })}
      </ul>
      {agregar && (
        <Link to="/empresa/locales/nuevo" className={clasesBoton("contorno", true)}>
          Agregar otro local
        </Link>
      )}
    </div>
  );
}

/** Lo que se mandó a revisión, sin poder cambiarlo. */
function Resumen({ d }: { d: Datos }) {
  const local = d.locales[0];
  const renglones = [
    ["RFC", d.fiscales.rfc],
    ["Razón social", d.fiscales.razonSocial],
    ["Código postal fiscal", d.fiscales.cpFiscal],
    ...(d.varios || !local
      ? []
      : [["Domicilio", `${local.domicilio}, ${local.municipio}, ${local.cp}`]]),
  ];
  return (
    <Tarjeta>
      <dl className="flex flex-col gap-4">
        {renglones.map(([nombre, valor]) => (
          <div key={nombre} className="flex flex-col">
            <dt className="text-sm text-ink-muted">{nombre}</dt>
            <dd className="font-medium break-words text-navy">{valor}</dd>
          </div>
        ))}
      </dl>
    </Tarjeta>
  );
}

function Formulario({ d, respuesta }: { d: Datos; respuesta: Route.ComponentProps["actionData"] }) {
  const navegacion = useNavigation();
  const intento =
    navegacion.state === "submitting" ? navegacion.formData?.get("intento") : undefined;
  const campos: Record<string, string> = respuesta?.campos ?? {};
  const unico = d.varios ? undefined : d.locales[0];

  return (
    <Form method="post" encType="multipart/form-data" noValidate className="flex flex-col gap-8">
      {respuesta?.error && <Aviso tono="error">{respuesta.error}</Aviso>}

      {d.varios && (
        <Bloque titulo="Tus locales" texto="Donde va a trabajar la gente y donde la entrevistas.">
          <ListaLocales d={d} agregar />
          {campos.locales && (
            <p className="text-sm font-semibold text-orange-texto">{campos.locales}</p>
          )}
        </Bloque>
      )}

      <Bloque
        titulo="Datos fiscales"
        texto="Cópialos igual que en tu constancia. Solo los ven quienes administran la cuenta y el equipo de InariMex."
      >
        <SubirConstancia guardada={d.fiscales.conConstancia} error={campos.constancia} />
        <Campo
          etiqueta="RFC"
          name="rfc"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={16}
          placeholder="Ej. ABC010203XY1"
          defaultValue={d.fiscales.rfc}
          error={campos.rfc}
        />
        <Campo
          etiqueta="Nombre o razón social"
          name="razonSocial"
          placeholder="Ej. Clínica Santa Lucía SA de CV"
          defaultValue={d.fiscales.razonSocial}
          error={campos.razonSocial}
        />
        <Campo
          etiqueta="Código postal fiscal"
          name="cpFiscal"
          inputMode="numeric"
          maxLength={5}
          placeholder="Ej. 50000"
          defaultValue={d.fiscales.cpFiscal}
          error={campos.cpFiscal}
        />
        <p className="text-sm text-ink-muted">
          Si eres persona física, borramos tu constancia al terminar la revisión.
        </p>
        <details className="text-ink-soft">
          <summary className="flex min-h-11 cursor-pointer items-center text-sky-600">
            Todavía no tengo RFC
          </summary>
          <p>
            Tramítalo gratis en sat.gob.mx con tu CURP. Toca "Guardar y seguir después" y regresa
            cuando lo tengas.
          </p>
        </details>
      </Bloque>

      {unico && (
        <Bloque
          titulo="Domicilio de tu local"
          texto="Aquí serán las entrevistas. Los candidatos lo verán en tus vacantes. No puede ser una casa particular."
        >
          <CamposDomicilio valores={unico} campos={campos} />
          {/* Guarda lo escrito antes de pasar a la pantalla del local. */}
          <Boton
            type="submit"
            name="intento"
            value="varios"
            variante="texto"
            className="-ml-5 self-start"
            cargando={intento === "varios"}
          >
            Contrato para más de un local
          </Boton>
        </Bloque>
      )}

      <div className="flex flex-col gap-3 border-t border-mist pt-6">
        <Boton
          type="submit"
          name="intento"
          value="enviar"
          anchoCompleto
          cargando={intento === "enviar"}
        >
          Enviar a revisión
        </Boton>
        <Boton
          type="submit"
          name="intento"
          value="guardar"
          variante="contorno"
          anchoCompleto
          cargando={intento === "guardar"}
        >
          Guardar y seguir después
        </Boton>
      </div>
    </Form>
  );
}

export default function Verificacion({ loaderData: d, actionData }: Route.ComponentProps) {
  if (d.editable) {
    return (
      <MarcoEmpresa empresa={d.empresa}>
        <PasoRegistro
          paso="verificacion"
          descripcion="Revisamos a cada empresa antes de que publique. Así cuidamos a quien busca trabajo y a las empresas reales."
        />
        {d.estado === "correccion_pedida" && (
          <Aviso tono="atencion" titulo="Nos falta que corrijas algo">
            {d.motivo}
          </Aviso>
        )}
        {d.estado === "rechazada" && (
          <Aviso tono="atencion" titulo="Ya puedes volver a solicitar">
            La vez pasada no pudimos verificarte por esto: {d.motivo}
          </Aviso>
        )}
        <Formulario d={d} respuesta={actionData} />
      </MarcoEmpresa>
    );
  }

  const enRevision = d.estado === "en_revision";
  const rechazada = d.estado === "rechazada";
  return (
    <MarcoEmpresa empresa={d.empresa}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {enRevision
            ? "Estamos revisando tu empresa"
            : rechazada
              ? "No pudimos verificar tu empresa"
              : "Tu empresa está verificada"}
        </h1>
        {enRevision && (
          <p className="text-ink-soft">
            Revisamos tu empresa en hasta 1 día hábil. Te avisamos por correo.
          </p>
        )}
      </header>

      {enRevision && (
        <>
          <NotaZorro>
            Ya recibí tus datos. Mientras los revisan, puedes dejar lista tu primera vacante.
          </NotaZorro>
          <Link to="/empresa/vacantes/nueva" className={clasesBoton("principal", true)}>
            Preparar una vacante
          </Link>
        </>
      )}
      {rechazada && (
        <Aviso tono="atencion" titulo="Motivo">
          {d.motivo}
          {d.puedeReintentarEl && (
            <p className="mt-2">
              Puedes volver a solicitar a partir del {fechaLarga(d.puedeReintentarEl)}, con datos
              corregidos.
            </p>
          )}
        </Aviso>
      )}

      {!rechazada && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy">
            {enRevision ? "Lo que enviaste" : "Datos fiscales"}
          </h2>
          <Resumen d={d} />
        </section>
      )}
      {!rechazada && d.varios && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy">Tus locales</h2>
          <ListaLocales d={d} agregar={!enRevision} />
        </section>
      )}
    </MarcoEmpresa>
  );
}
