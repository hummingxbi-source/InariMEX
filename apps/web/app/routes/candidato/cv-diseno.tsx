import { DISENOS, esquemaCvDiseno, esquemaVisibilidad } from "@inarimex/esquemas";
import { Aviso, Boton, Casilla } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv } from "../../features/cv/PasoCv";
import { NOMBRE_DISENO } from "../../features/cv/textos";
import type { Route } from "./+types/cv-diseno";
import { encabezadosPrivados, entrarComoCandidato, errorConEncabezados } from "./acceso.server";

// RF-10, paso 5 · Diseño y RF-14 · visibilidad. La vista previa A4 (RF-12) llega en el
// siguiente PR con packages/cv-plantillas.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Diseño · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await servicioDeCv(sesion, env).obtener(usuario.id);
  return data(
    { porcentaje: calcularProgreso(cv).porcentaje, diseno: cv.diseno, visible: cv.visible },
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
    return redirect("/candidato", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function CvDiseno({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";

  return (
    <MarcoCandidato>
      <PasoCv
        paso="diseno"
        porcentaje={loaderData.porcentaje}
        descripcion="Elige cómo se verá tu CV. Lo puedes cambiar cuando quieras."
      >
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Diseño del CV</legend>
            {DISENOS.map((d) => (
              <label
                key={d}
                className="flex cursor-pointer gap-3 rounded-campo border border-mist bg-paper-2 p-4 has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
              >
                <input
                  type="radio"
                  name="diseno"
                  value={d}
                  defaultChecked={loaderData.diseno === d}
                  className="mt-1 size-5 shrink-0 accent-navy focus-visible:outline-none"
                />
                <span className="flex flex-col gap-1">
                  <span className="font-semibold text-navy">{NOMBRE_DISENO[d].titulo}</span>
                  <span className="text-sm text-ink-soft">{NOMBRE_DISENO[d].texto}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-1">
            <Casilla
              etiqueta="Que las empresas me encuentren"
              name="visible"
              defaultChecked={loaderData.visible}
            />
            <p className="text-sm text-ink-muted">
              Las empresas ven tu perfil sin tu correo ni tu celular. Las empresas a las que te
              postules sí los ven.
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
