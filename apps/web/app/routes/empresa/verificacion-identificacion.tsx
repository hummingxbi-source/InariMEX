import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { verificarOrigen } from "../../../server/nucleo";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { SubirDocumento } from "../../features/registro-empresa/SubirDocumento";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/verificacion-identificacion";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";
import { archivoDe, formularioConArchivos, RUTA_PENDIENTE } from "./documentos.server";

// RF-96 · INE por los dos lados, solo para quien se registró con un correo genérico. Sin selfie. La
// app no la vuelve a enseñar: solo dice si ya está guardada.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Confirma quién eres · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeVerificacion(sesion, env).expediente(usuario.id);
    if (!e.editable || !e.pideIdentificacion) {
      throw redirect("/empresa/verificacion", { headers: encabezados });
    }
    return data(
      {
        empresa: e.empresa.nombreComercial,
        estado: e.empresa.estadoVerificacion,
        motivo: e.motivo,
        identificacion: e.identificacion,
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
    const formulario = await formularioConArchivos(request, 2);
    const servicio = servicioDeVerificacion(acceso.sesion, env);
    await servicio.guardarIdentificacion(acceso.usuario.id, {
      frente: await archivoDe(formulario, "frente"),
      reverso: await archivoDe(formulario, "reverso"),
    });
    const { falta } = await servicio.enviar(acceso.usuario.id);
    return redirect(falta ? RUTA_PENDIENTE[falta] : "/empresa/verificacion", {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VerificacionIdentificacion({
  loaderData: d,
  actionData,
}: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const campos: Record<string, string> = actionData?.campos ?? {};
  return (
    <MarcoEmpresa empresa={d.empresa}>
      <PasoRegistro
        paso="identificacion"
        conIdentificacion
        regresar="/empresa/verificacion/domicilio"
        descripcion="Te registraste con un correo personal, así que necesitamos saber quién representa a la empresa."
      />
      <AvisoRevision estado={d.estado} motivo={d.motivo} />
      <Form method="post" encType="multipart/form-data" noValidate className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <SubirDocumento
          nombre="frente"
          etiqueta="INE, por el frente"
          guardado={d.identificacion.frente}
          textoGuardado="Frente guardado"
          error={campos.frente}
        />
        <SubirDocumento
          nombre="reverso"
          etiqueta="INE, por atrás"
          guardado={d.identificacion.reverso}
          textoGuardado="Reverso guardado"
          error={campos.reverso}
        />
        <p className="text-sm text-ink-muted">
          Solo la usamos para confirmar que trabajas en la empresa. La borramos al terminar la
          revisión.
        </p>
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Enviar a revisión
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
