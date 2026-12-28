import { esquemaPreferenciasAvisos } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDePreferencias } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { OpcionesDeAvisos } from "../../features/avisos/OpcionesDeAvisos";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "../cuenta/acceso.server";
import type { Route } from "./+types/preferencias";

// RF-62 · Qué correos quiero recibir. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis avisos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const preferencias = await servicioDePreferencias(sesion, env).mias();
    // Los administradores lo eligen en su panel.
    if (preferencias.some((p) => p.categoria === "administracion")) {
      throw redirect("/admin", { headers: encabezados });
    }
    return data({ preferencias }, { headers: encabezados });
  } catch (error) {
    siYaNoHayCuenta(error, request);
    throw error;
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  try {
    verificarOrigen(request);
  } catch (error) {
    return errorDeFormulario(error);
  }
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const elegidas = validar(
      esquemaPreferenciasAvisos,
      datosDeFormulario(await request.formData()),
    );
    await servicioDePreferencias(sesion, env).guardar(elegidas);
    return data({ listo: true as const }, { headers: encabezados });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

export default function Preferencias({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { preferencias } = loaderData;

  return (
    <MarcoCuenta
      rol={preferencias.some((p) => p.categoria === "postulantes") ? "empresa" : "candidato"}
      titulo="Mis avisos por correo"
    >
      <Form method="post" className="flex flex-col gap-6">
        {actionData &&
          ("listo" in actionData ? (
            <Aviso tono="exito" role="status">
              Guardamos tu elección.
            </Aviso>
          ) : (
            <Aviso tono="error">
              {Object.values(actionData.campos ?? {})[0] ?? actionData.error}
            </Aviso>
          ))}
        <OpcionesDeAvisos preferencias={preferencias} />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar
        </Boton>
      </Form>
    </MarcoCuenta>
  );
}
