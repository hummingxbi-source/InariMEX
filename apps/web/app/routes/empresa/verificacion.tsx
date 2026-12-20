import { esquemaDatosFiscales } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, clasesBoton } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Desplegable } from "../../features/formularios/Desplegable";
import { Seccion } from "../../features/formularios/Seccion";
import { useValidacion } from "../../features/formularios/useValidacion";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { AvanceRevision, Expediente } from "../../features/registro-empresa/Expediente";
import { ListaSucursales } from "../../features/registro-empresa/ListaSucursales";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { SubirDocumento } from "../../features/registro-empresa/SubirDocumento";
import { IconoDocumento, IconoSucursales } from "../../features/vacantes/iconos";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/verificacion";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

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
        // Sin la ruta del archivo: al navegador solo le llega si ya hay uno y cuánto pesa.
        fiscales: {
          rfc: e.rfc?.rfc ?? "",
          razonSocial: e.rfc?.razonSocial ?? "",
          cpFiscal: e.rfc?.cpFiscal ?? "",
        },
        constancia: e.constancia ? { bytes: e.constancia.bytes } : null,
        // Se descarga la del RFC guardado, no una recién subida.
        conConstancia: Boolean(e.rfc?.constanciaRuta),
        enviadaEl: e.enviadaEl,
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

const sinEmpezar = (datos: Record<string, unknown>) =>
  ["rfc", "razonSocial", "cpFiscal"].every((campo) => !String(datos[campo] ?? "").trim());

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const datos = datosDeFormulario(await request.formData());
    // "Guardar y salir" acepta la pantalla vacía; si ya empezó, los tres datos van juntos.
    const salir = datos.intento === "salir";
    const fiscales = salir && sinEmpezar(datos) ? null : validar(esquemaDatosFiscales, datos);
    await servicioDeVerificacion(acceso.sesion, env).guardarFiscales(acceso.usuario.id, {
      fiscales,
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
  const { campo, errores, formulario } = useValidacion(esquemaDatosFiscales, respuesta, {
    libre: (boton, valores) => boton === "salir" && sinEmpezar(valores),
  });
  const [subiendo, setSubiendo] = useState(false);

  return (
    <Form method="post" {...formulario} className="flex flex-col gap-6">
      {respuesta?.error && <Aviso tono="error">{respuesta.error}</Aviso>}
      <Seccion
        Icono={IconoDocumento}
        titulo="Tu constancia"
        texto="Descárgala en sat.gob.mx si no la tienes a la mano."
      >
        <SubirDocumento
          documento="constancia"
          etiqueta="Constancia de Situación Fiscal"
          guardado={d.constancia}
          descarga={d.conConstancia ? "/empresa/verificacion/constancia" : undefined}
          error={errores.constancia}
          alOcupar={setSubiendo}
        />
      </Seccion>
      <Seccion
        Icono={IconoSucursales}
        titulo="Los datos que vienen ahí"
        texto="Cópialos igual que en tu constancia."
      >
        <div className="flex flex-col">
          <Campo
            {...campo("rfc")}
            etiqueta="RFC"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={16}
            placeholder="Ej. ABC010203XY1"
            defaultValue={d.fiscales.rfc}
          />
          {errores.rfc?.includes("ya está registrado") && (
            <Link
              to="/empresa/acceso"
              className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
            >
              Es mi empresa, pedir acceso
            </Link>
          )}
        </div>
        <Campo
          {...campo("razonSocial")}
          etiqueta="Nombre o razón social"
          placeholder="Ej. Clínica Santa Lucía SA de CV"
          defaultValue={d.fiscales.razonSocial}
        />
        <Campo
          {...campo("cpFiscal")}
          etiqueta="Código postal fiscal"
          inputMode="numeric"
          maxLength={5}
          placeholder="Ej. 50000"
          defaultValue={d.fiscales.cpFiscal}
        />
      </Seccion>
      <Desplegable titulo="Todavía no tengo RFC">
        <p className="text-ink-soft">
          Tramítalo gratis en sat.gob.mx con tu CURP. Toca "Guardar y salir" y regresa cuando lo
          tengas.
        </p>
      </Desplegable>
      <p className="text-sm text-ink-muted">
        Estos datos solo los ven quienes administran la cuenta y el equipo de InariMex. Si eres
        persona física, borramos tu constancia al terminar la revisión.
      </p>
      <div className="flex flex-col gap-3">
        <Boton
          type="submit"
          name="intento"
          value="seguir"
          anchoCompleto
          disabled={subiendo}
          cargando={intento === "seguir"}
        >
          {subiendo ? "Espera a que termine de subir" : "Guardar y seguir"}
        </Boton>
        <Boton
          type="submit"
          name="intento"
          value="salir"
          variante="contorno"
          anchoCompleto
          disabled={subiendo}
          cargando={intento === "salir"}
        >
          Guardar y salir
        </Boton>
      </div>
    </Form>
  );
}

export default function Verificacion({ loaderData: d, actionData }: Route.ComponentProps) {
  if (d.editable) {
    return (
      <PasoRegistro
        empresa={d.empresa}
        paso="fiscales"
        regresar="/empresa/perfil?registro=si"
        conIdentificacion={d.conIdentificacion}
        descripcion="Revisamos a cada empresa antes de que publique. Así los candidatos confían en ti."
      >
        <AvisoRevision estado={d.estado} motivo={d.motivo} />
        <Formulario d={d} respuesta={actionData} />
      </PasoRegistro>
    );
  }

  if (d.estado === "rechazada") {
    return (
      <MarcoEmpresa empresa={d.empresa} titulo="No pudimos verificar tu empresa">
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

  const enRevision = d.estado === "en_revision";
  return (
    <MarcoEmpresa
      empresa={d.empresa}
      titulo={enRevision ? "Estamos revisando tu empresa" : "Tu empresa está verificada"}
      detalle={
        enRevision
          ? "Tarda hasta 1 día hábil. Te avisamos por correo."
          : "Ya puedes publicar vacantes."
      }
      regresar={{ a: "/empresa", texto: "Mis vacantes" }}
    >
      {enRevision && (
        <AvanceRevision enviada={d.enviadaEl ? fechaLarga(d.enviadaEl) : null}>
          <Link to="/empresa/vacantes/nueva" className={clasesBoton("principal", true)}>
            Preparar una vacante
          </Link>
        </AvanceRevision>
      )}
      <Expediente
        titulo={enRevision ? "Lo que enviaste" : "Datos fiscales"}
        empresa={d.empresa}
        fiscales={d.fiscales}
        conConstancia={d.conConstancia}
        domicilio={d.varias ? undefined : d.sucursales[0]}
        verificada={!enRevision}
      />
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
