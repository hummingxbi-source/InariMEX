import { esquemaDatosFiscales } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { ListaSucursales } from "../../features/registro-empresa/ListaSucursales";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { SubirDocumento } from "../../features/registro-empresa/SubirDocumento";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/verificacion";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";
import { archivoDe, formularioConArchivos } from "./documentos.server";

// RF-95 · Verificación, primera pantalla: constancia y RFC. Cuando ya no se puede editar, la misma
// ruta enseña en qué va la revisión (EMPRESA-CIERRE 3.1). Solo el dueño de la cuenta la abre.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.editable ? "Datos fiscales" : "Verificación"} · InariMex` }];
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
        varias: e.varias,
        conIdentificacion: e.pideIdentificacion,
        motivo: e.motivo,
        puedeReintentarEl: e.puedeReintentarEl,
        // Sin la ruta del archivo: al navegador solo le llega si ya hay uno.
        fiscales: {
          rfc: e.rfc?.rfc ?? "",
          razonSocial: e.rfc?.razonSocial ?? "",
          cpFiscal: e.rfc?.cpFiscal ?? "",
          conConstancia: Boolean(e.rfc?.constanciaRuta),
        },
        sucursales: e.sucursales.map((s) => ({
          id: s.id,
          nombreCorto: s.nombreCorto,
          domicilio: s.domicilio ?? "",
          municipio: s.municipio ?? "",
          cp: s.cp ?? "",
          estado: s.estadoVerificacion,
        })),
      },
      { headers: encabezados },
    );
  } catch (error) {
    errorDeCarga(error, encabezados);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const formulario = await formularioConArchivos(request, 1);
    const datos = datosDeFormulario(formulario);
    // "Guardar y salir" acepta la pantalla vacía; si ya empezó, los tres datos van juntos.
    const salir = datos.intento === "salir";
    const empezo = ["rfc", "razonSocial", "cpFiscal"].some((campo) => datos[campo]?.trim());
    const fiscales = salir && !empezo ? null : validar(esquemaDatosFiscales, datos);
    await servicioDeVerificacion(acceso.sesion, env).guardarFiscales(acceso.usuario.id, {
      fiscales,
      constancia: await archivoDe(formulario, "constancia"),
      parcial: salir,
    });
    return redirect(salir ? "/empresa?avance=guardado" : "/empresa/verificacion/domicilio", {
      headers: encabezados,
    });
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

function Formulario({ d, respuesta }: { d: Datos; respuesta: Route.ComponentProps["actionData"] }) {
  const navegacion = useNavigation();
  const intento =
    navegacion.state === "submitting" ? navegacion.formData?.get("intento") : undefined;
  const campos: Record<string, string> = respuesta?.campos ?? {};

  return (
    <Form method="post" encType="multipart/form-data" noValidate className="flex flex-col gap-6">
      {respuesta?.error && <Aviso tono="error">{respuesta.error}</Aviso>}
      <div className="flex flex-col">
        <SubirDocumento
          nombre="constancia"
          etiqueta="Constancia de Situación Fiscal"
          guardado={d.fiscales.conConstancia}
          textoGuardado="Constancia guardada"
          error={campos.constancia}
        />
        {d.fiscales.conConstancia && (
          <a
            href="/empresa/verificacion/constancia"
            className="inline-flex min-h-11 items-center self-start text-sm text-sky-600 underline-offset-4 hover:underline"
          >
            Descargar la que guardé
          </a>
        )}
      </div>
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
      {campos.rfc?.includes("ya está registrado") && (
        <Link
          to="/empresa/acceso"
          className="-mt-4 inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Es mi empresa, pedir acceso
        </Link>
      )}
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
        Estos datos solo los ven quienes administran la cuenta y el equipo de InariMex. Si eres
        persona física, borramos tu constancia al terminar la revisión.
      </p>
      <details className="text-ink-soft">
        <summary className="flex min-h-11 cursor-pointer items-center text-sky-600">
          Todavía no tengo RFC
        </summary>
        <p>
          Tramítalo gratis en sat.gob.mx con tu CURP. Toca "Guardar y salir" y regresa cuando lo
          tengas.
        </p>
      </details>
      <div className="flex flex-col gap-3">
        <Boton
          type="submit"
          name="intento"
          value="seguir"
          anchoCompleto
          cargando={intento === "seguir"}
        >
          Guardar y seguir
        </Boton>
        <Boton
          type="submit"
          name="intento"
          value="salir"
          variante="contorno"
          anchoCompleto
          cargando={intento === "salir"}
        >
          Guardar y salir
        </Boton>
      </div>
    </Form>
  );
}

/** Lo que se mandó a revisión, sin poder cambiarlo. */
function Resumen({ d }: { d: Datos }) {
  const unica = d.varias ? undefined : d.sucursales[0];
  const renglones = [
    ["RFC", d.fiscales.rfc],
    ["Razón social", d.fiscales.razonSocial],
    ["Código postal fiscal", d.fiscales.cpFiscal],
    ...(unica ? [["Domicilio", `${unica.domicilio}, ${unica.municipio}, ${unica.cp}`]] : []),
  ];
  return (
    <Tarjeta>
      <dl className="flex flex-col gap-4">
        {renglones.map(([nombre, valor]) => (
          <div key={nombre} className="flex flex-col">
            <dt className="text-sm text-ink-muted">{nombre}</dt>
            <dd className="font-medium break-words text-navy">{valor || "Sin capturar"}</dd>
          </div>
        ))}
      </dl>
    </Tarjeta>
  );
}

export default function Verificacion({ loaderData: d, actionData }: Route.ComponentProps) {
  if (d.editable) {
    return (
      <MarcoEmpresa empresa={d.empresa}>
        <PasoRegistro
          paso="fiscales"
          conIdentificacion={d.conIdentificacion}
          descripcion="Revisamos a cada empresa antes de que publique. Cópialos igual que en tu constancia."
        />
        <AvisoRevision estado={d.estado} motivo={d.motivo} />
        <Formulario d={d} respuesta={actionData} />
      </MarcoEmpresa>
    );
  }

  const enRevision = d.estado === "en_revision";
  if (d.estado === "rechazada") {
    return (
      <MarcoEmpresa empresa={d.empresa}>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          No pudimos verificar tu empresa
        </h1>
        <Aviso tono="atencion" titulo="Motivo">
          {d.motivo}
          {d.puedeReintentarEl && (
            <p className="mt-2">
              Puedes volver a solicitar a partir del {fechaLarga(d.puedeReintentarEl)}, con datos
              corregidos.
            </p>
          )}
        </Aviso>
      </MarcoEmpresa>
    );
  }

  return (
    <MarcoEmpresa empresa={d.empresa}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {enRevision ? "Estamos revisando tu empresa" : "Tu empresa está verificada"}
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
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold text-navy">
          {enRevision ? "Lo que enviaste" : "Datos fiscales"}
        </h2>
        <Resumen d={d} />
      </section>
      {(d.varias || !enRevision) && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy">Tus sucursales</h2>
          <ListaSucursales
            sucursales={d.sucursales}
            agregar={!enRevision}
            mostrarEstado={!enRevision}
          />
        </section>
      )}
    </MarcoEmpresa>
  );
}
