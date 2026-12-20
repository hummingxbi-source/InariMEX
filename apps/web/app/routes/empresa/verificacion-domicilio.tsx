import { esquemaDomicilio } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { Seccion } from "../../features/formularios/Seccion";
import { useValidacion } from "../../features/formularios/useValidacion";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { CamposDomicilio } from "../../features/registro-empresa/CamposDomicilio";
import { ListaSucursales } from "../../features/registro-empresa/ListaSucursales";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { IconoUbicacion } from "../../features/vacantes/iconos";
import type { Route } from "./+types/verificacion-domicilio";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";
import { RUTA_PENDIENTE } from "./documentos.server";

// RF-95 · Verificación, segunda pantalla. Con una sucursal, su domicilio; con varias, la lista, y
// cada una se completa en /empresa/sucursales/:id. Aquí se envía, salvo que falte identificarse.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.varias ? "Tus sucursales" : "Domicilio"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeVerificacion(sesion, env).expediente(usuario.id);
    if (!e.editable) throw redirect("/empresa/verificacion", { headers: encabezados });
    return data(
      {
        empresa: e.empresa.nombreComercial,
        estado: e.empresa.estadoVerificacion,
        motivo: e.motivo,
        varias: e.varias,
        conIdentificacion: e.pideIdentificacion,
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
    const datos = datosDeFormulario(await request.formData());
    const servicio = servicioDeVerificacion(acceso.sesion, env);

    // Con varias sucursales el formulario no trae domicilio: ya se guardó en cada pantalla.
    if ("domicilio" in datos) {
      const id = await servicio.guardarDomicilio(
        acceso.usuario.id,
        validar(esquemaDomicilio, datos),
      );
      if (datos.intento === "varias") {
        return redirect(`/empresa/sucursales/${id}`, { headers: encabezados });
      }
    }
    const { falta } = await servicio.enviar(acceso.usuario.id);
    if (falta === "domicilio") {
      throw new EntradaInvalida({ sucursales: "Completa el nombre y el domicilio de cada una" });
    }
    return redirect(falta ? RUTA_PENDIENTE[falta] : "/empresa/verificacion", {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VerificacionDomicilio({ loaderData: d, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const intento =
    navegacion.state === "submitting" ? navegacion.formData?.get("intento") : undefined;
  const unica = d.varias ? undefined : d.sucursales[0];
  // Con varias no hay campos aquí: cada sucursal se llena en su pantalla.
  const { campo, errores, formulario } = useValidacion(
    unica ? esquemaDomicilio : z.object({}),
    actionData,
  );

  return (
    <PasoRegistro
      empresa={d.empresa}
      paso="domicilio"
      conIdentificacion={d.conIdentificacion}
      regresar="/empresa/verificacion"
      titulo={d.varias ? "Tus sucursales" : "Domicilio"}
      descripcion={d.varias ? "Donde va a trabajar la gente y donde la entrevistas." : undefined}
    >
      <AvisoRevision estado={d.estado} motivo={d.motivo} />
      <Form method="post" {...formulario} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{errores.sucursales ?? actionData.error}</Aviso>}
        {unica ? (
          <>
            <Seccion
              Icono={IconoUbicacion}
              titulo="Tu sucursal"
              texto="Los candidatos lo verán en tus vacantes. No puede ser una casa particular."
            >
              <CamposDomicilio valores={unica} campo={campo} />
            </Seccion>
            {/* Guarda lo escrito antes de pasar a la pantalla de la sucursal. */}
            <Boton
              type="submit"
              name="intento"
              value="varias"
              variante="texto"
              className="-ml-5 self-start"
              cargando={intento === "varias"}
            >
              Contrato para más de una sucursal
            </Boton>
          </>
        ) : (
          <ListaSucursales sucursales={d.sucursales} agregar />
        )}
        <Boton
          type="submit"
          name="intento"
          value="enviar"
          anchoCompleto
          cargando={intento === "enviar"}
        >
          {d.conIdentificacion ? "Guardar y seguir" : "Enviar a revisión"}
        </Boton>
      </Form>
    </PasoRegistro>
  );
}
