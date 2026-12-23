import { esquemaDatosFiscales } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, clasesBoton, IconoAlerta } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Desplegable } from "../../features/formularios/Desplegable";
import { useValidacion } from "../../features/formularios/useValidacion";
import { TarjetaPendiente } from "../../features/panel-empresa/TarjetaPendiente";
import { AvisoRevision, MotivoRevision } from "../../features/registro-empresa/AvisoRevision";
import { AvanceRevision, Expediente } from "../../features/registro-empresa/Expediente";
import { ListaSucursales } from "../../features/registro-empresa/ListaSucursales";
import { AccionRegistro, GrupoRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import {
  RESUMEN,
  useDesdeElResumen,
  vieneDelResumen,
} from "../../features/registro-empresa/resumen";
import { type DatosLeidos, SubirDocumento } from "../../features/registro-empresa/SubirDocumento";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/verificacion";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-95 · Etapa 3, "Verificación" (D-073): constancia y RFC. La constancia va primero y, si el PDF
// se puede leer, llena RFC, razón social y código postal (D-075). Cuando ya no se puede editar, la
// misma ruta enseña en qué va la revisión (EMPRESA-CIERRE 3.1). Solo el dueño de la cuenta la abre.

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
    const siguiente = vieneDelResumen(request) ? RESUMEN : "/empresa/verificacion/contacto";
    return redirect(salir ? "/empresa?avance=guardado" : siguiente, {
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
  const alResumen = useDesdeElResumen();
  const navegacion = useNavigation();
  const intento =
    navegacion.state === "submitting" ? navegacion.formData?.get("intento") : undefined;
  const { campo, errores, formulario } = useValidacion(esquemaDatosFiscales, respuesta, {
    libre: (boton, valores) => boton === "salir" && sinEmpezar(valores),
  });
  const [subiendo, setSubiendo] = useState(false);
  const [leida, setLeida] = useState(false);

  /** Llena los campos con lo que trae la constancia, como si la persona lo hubiera escrito. */
  function llenar(datos: DatosLeidos) {
    const f = formulario.ref.current;
    if (!f) return;
    const poner = (nombre: string, valor: string | null) => {
      const campoHtml = f.elements.namedItem(nombre);
      if (!valor || !(campoHtml instanceof HTMLInputElement)) return;
      campoHtml.value = valor;
      campoHtml.dispatchEvent(new Event("input", { bubbles: true }));
    };
    poner("rfc", datos.rfc);
    poner("razonSocial", datos.razonSocial);
    poner("cpFiscal", datos.cpFiscal);
    setLeida(true);
  }

  return (
    <Form method="post" {...formulario} className="flex flex-col gap-8">
      {respuesta?.error && <Aviso tono="error">{respuesta.error}</Aviso>}
      <SubirDocumento
        documento="constancia"
        etiqueta="Constancia de Situación Fiscal"
        ayuda="La descargas en sat.gob.mx con tu RFC y contraseña. Mejor en PDF: así leemos tus datos y no los escribes."
        guardado={d.constancia}
        descarga={d.conConstancia ? "/empresa/verificacion/constancia" : undefined}
        error={errores.constancia}
        alOcupar={setSubiendo}
        alLeer={llenar}
      />
      <GrupoRegistro
        titulo={leida ? "Revisa lo que leímos de tu constancia" : "Los datos de tu constancia"}
        texto={leida ? "Si algo no coincide, corrígelo." : "Cópialos igual que en tu constancia."}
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
      </GrupoRegistro>
      <Desplegable titulo="Todavía no tengo RFC">
        <p className="text-ink-soft">
          Tramítalo gratis en sat.gob.mx con tu CURP. Toca "Guardar y salir" y regresa cuando lo
          tengas.
        </p>
      </Desplegable>
      <p className="text-sm text-ink-muted">
        Si eres persona física, borramos tu constancia al terminar la revisión.
      </p>
      <AccionRegistro>
        <Boton
          type="submit"
          name="intento"
          value="seguir"
          anchoCompleto
          disabled={subiendo}
          cargando={intento === "seguir"}
        >
          {subiendo
            ? "Espera a que termine de subir"
            : alResumen
              ? "Guardar y volver al resumen"
              : "Guardar y seguir"}
        </Boton>
        <Boton
          type="submit"
          name="intento"
          value="salir"
          variante="texto"
          anchoCompleto
          disabled={subiendo}
          cargando={intento === "salir"}
        >
          Guardar y salir
        </Boton>
      </AccionRegistro>
    </Form>
  );
}

export default function Verificacion({ loaderData: d, actionData }: Route.ComponentProps) {
  const alResumen = useDesdeElResumen();
  if (d.editable) {
    return (
      <PasoRegistro
        paso="fiscales"
        pregunta="Sube tu constancia de situación fiscal"
        ayuda="Revisamos a cada empresa antes de que publique. Así los candidatos confían en ti."
        regresar={
          alResumen ? { a: RESUMEN, texto: "Volver al resumen" } : "/empresa/verificacion/domicilio"
        }
      >
        <AvisoRevision estado={d.estado} motivo={d.motivo} />
        <Formulario d={d} respuesta={actionData} />
      </PasoRegistro>
    );
  }

  if (d.estado === "rechazada") {
    return (
      <MarcoEmpresa titulo="Verificación">
        <TarjetaPendiente
          Icono={IconoAlerta}
          tono="alto"
          titulo="No pudimos verificar tu empresa"
          pie={d.motivo && <MotivoRevision motivo={d.motivo} />}
        >
          {d.puedeReintentarEl ? (
            <>
              Puedes volver a solicitar a partir del{" "}
              <strong className="font-semibold text-navy">{fechaLarga(d.puedeReintentarEl)}</strong>
              , con los datos corregidos.
            </>
          ) : (
            "Ya puedes volver a solicitar con los datos corregidos."
          )}
        </TarjetaPendiente>
      </MarcoEmpresa>
    );
  }

  const enRevision = d.estado === "en_revision";
  return (
    <MarcoEmpresa
      titulo={enRevision ? "Estamos revisando tu empresa" : "Verificación y datos fiscales"}
      detalle={enRevision ? undefined : "Tu empresa está verificada: ya puedes publicar vacantes."}
    >
      {enRevision && (
        <>
          <NotaZorro>
            Ya tengo tus datos. Reviso tu empresa en 1 día hábil y te aviso por correo.
          </NotaZorro>
          <AvanceRevision enviada={d.enviadaEl ? fechaLarga(d.enviadaEl) : null}>
            <Link to="/empresa/vacantes/nueva" className={clasesBoton("principal", true)}>
              Preparar una vacante
            </Link>
          </AvanceRevision>
        </>
      )}
      <Expediente
        titulo={enRevision ? "Lo que enviaste" : "Datos fiscales"}
        empresa={d.empresa}
        fiscales={d.fiscales}
        conConstancia={d.conConstancia}
        domicilio={d.varias ? undefined : d.sucursales[0]}
        verificada={!enRevision}
      />
      {d.varias && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy">Tus sucursales</h2>
          <ListaSucursales sucursales={d.sucursales} agregar={false} mostrarEstado={!enRevision} />
        </section>
      )}
    </MarcoEmpresa>
  );
}
