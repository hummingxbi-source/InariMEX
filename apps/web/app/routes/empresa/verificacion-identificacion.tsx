import { Aviso, Boton } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { EntradaInvalida, verificarOrigen } from "../../../server/nucleo";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { AccionRegistro, GrupoRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { RESUMEN, useDesdeElResumen } from "../../features/registro-empresa/resumen";
import { SubirDocumento } from "../../features/registro-empresa/SubirDocumento";
import type { Route } from "./+types/verificacion-identificacion";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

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
        frente: e.identificacion.frente && { bytes: e.identificacion.frente.bytes },
        reverso: e.identificacion.reverso && { bytes: e.identificacion.reverso.bytes },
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
    // Los dos lados ya se subieron (documento.ts): aquí solo se revisa que estén y se sigue a
    // "Revisa y envía" (D-073).
    const { faltan } = await servicioDeVerificacion(acceso.sesion, env).expediente(
      acceso.usuario.id,
    );
    if (faltan.includes("identificacion")) {
      throw new EntradaInvalida({ frente: "Sube tu INE por los dos lados" });
    }
    return redirect("/empresa/verificacion/revisar", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VerificacionIdentificacion({
  loaderData: d,
  actionData,
}: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const alResumen = useDesdeElResumen();
  const campos: Record<string, string> = actionData?.campos ?? {};
  const [ocupados, setOcupados] = useState({ frente: false, reverso: false });
  const subiendo = ocupados.frente || ocupados.reverso;
  return (
    <PasoRegistro
      paso="identificacion"
      pregunta="Confirma quién eres"
      ayuda="Te registraste con un correo personal, así que necesitamos saber quién representa a la empresa."
      regresar={
        alResumen ? { a: RESUMEN, texto: "Volver al resumen" } : "/empresa/verificacion/contacto"
      }
    >
      <AvisoRevision estado={d.estado} motivo={d.motivo} />
      <Form method="post" className="flex flex-col gap-8">
        {actionData?.error && <Aviso tono="error">{campos.frente ?? actionData.error}</Aviso>}
        <GrupoRegistro
          titulo="Tu INE, por los dos lados"
          texto="Solo la usamos para confirmar que trabajas en la empresa. La borramos al terminar la revisión."
        >
          <SubirDocumento
            documento="frente"
            etiqueta="Por el frente"
            guardado={d.frente}
            alOcupar={(frente) => setOcupados((o) => ({ ...o, frente }))}
          />
          <SubirDocumento
            documento="reverso"
            etiqueta="Por atrás"
            guardado={d.reverso}
            alOcupar={(reverso) => setOcupados((o) => ({ ...o, reverso }))}
          />
        </GrupoRegistro>
        <AccionRegistro>
          <Boton type="submit" anchoCompleto disabled={subiendo} cargando={enviando}>
            {subiendo ? "Espera a que termine de subir" : "Guardar y seguir"}
          </Boton>
        </AccionRegistro>
      </Form>
    </PasoRegistro>
  );
}
