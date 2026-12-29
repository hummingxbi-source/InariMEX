import { DISENOS, esquemaCvDiseno, esquemaVisibilidad } from "@inarimex/esquemas";
import { Aviso, Boton, Casilla } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import {
  aDatosPlantilla,
  calcularProgreso,
  servicioDeCv,
} from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv } from "../../features/cv/PasoCv";
import { NOMBRE_DISENO } from "../../features/cv/textos";
import { VistaPreviaCv } from "../../features/cv/VistaPreviaCv";
import type { Route } from "./+types/cv-diseno";
import {
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";

// RF-10, paso 5 · Diseño con vista previa A4 al instante (RF-12) y RF-14 · visibilidad.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Diseño · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data(
    {
      porcentaje: calcularProgreso(cv).porcentaje,
      pasosHechos: calcularProgreso(cv).pasos,
      diseno: cv.diseno,
      visible: cv.visible,
      plantilla: aDatosPlantilla(cv, cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null),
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
    const formulario = datosDeFormulario(await request.formData());
    const { diseno } = validar(esquemaCvDiseno, formulario);
    const { visible } = validar(esquemaVisibilidad, formulario);
    const servicio = servicioDeCv(acceso.sesion, env);
    await servicio.guardarDiseno(acceso.usuario.id, diseno);
    await servicio.cambiarVisibilidad(acceso.usuario.id, visible);
    // Con el CV completo, a festejar; si falta algo, al inicio, que dice qué falta.
    const completo = calcularProgreso(await servicio.obtener(acceso.usuario.id)).completo;
    return redirect(completo ? "/candidato/cv/listo" : "/candidato", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function CvDiseno({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const [diseno, setDiseno] = useState(loaderData.diseno);

  return (
    <MarcoCandidato amplio>
      <PasoCv
        paso="diseno"
        porcentaje={loaderData.porcentaje}
        pasosHechos={loaderData.pasosHechos}
        descripcion="Último paso. Elige cómo se verá tu CV; lo puedes cambiar cuando quieras."
      >
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Diseño del CV</legend>
            <div className="grid grid-cols-3 gap-2">
              {DISENOS.map((d) => (
                <label
                  key={d}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-campo border border-mist bg-paper-2 px-2 text-center font-semibold text-navy has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
                >
                  <input
                    type="radio"
                    name="diseno"
                    value={d}
                    checked={diseno === d}
                    onChange={() => setDiseno(d)}
                    className="sr-only"
                  />
                  {NOMBRE_DISENO[d].titulo}
                </label>
              ))}
            </div>
            <p className="text-sm text-ink-soft" aria-live="polite">
              {NOMBRE_DISENO[diseno].texto}
            </p>
          </fieldset>

          <VistaPreviaCv datos={loaderData.plantilla} diseno={diseno} />

          <div className="flex flex-col gap-1">
            <Casilla
              etiqueta="Que las empresas me encuentren"
              name="visible"
              defaultChecked={loaderData.visible}
            />
            <p className="text-sm text-ink-muted">
              Ven tu perfil sin tu correo ni tu celular. Esos solo los ve la empresa con la que
              confirmas una entrevista. Para ocultarte solo de una empresa, entra a Mi CV y toca
              “Quién ve mi CV”.
            </p>
          </div>

          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar
          </Boton>
        </Form>
      </PasoCv>
    </MarcoCandidato>
  );
}
