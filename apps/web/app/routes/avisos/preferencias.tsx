import { esquemaPreferenciaAvisos } from "@inarimex/esquemas";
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
    const { categoria, frecuencia } = await servicioDePreferencias(sesion, env).mia();
    // Los administradores lo eligen en su panel.
    if (categoria === "administracion") throw redirect("/admin", { headers: encabezados });
    return data({ categoria, frecuencia }, { headers: encabezados });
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
    const { frecuencia } = validar(
      esquemaPreferenciaAvisos,
      datosDeFormulario(await request.formData()),
    );
    await servicioDePreferencias(sesion, env).guardar(frecuencia);
    return data({ listo: true as const }, { headers: encabezados });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

export default function Preferencias({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { categoria, frecuencia } = loaderData;

  return (
    <MarcoCuenta
      rol={categoria === "postulantes" ? "empresa" : "candidato"}
      titulo="Mis avisos por correo"
    >
      <Form method="post" className="flex flex-col gap-6">
        {actionData &&
          ("listo" in actionData ? (
            <Aviso tono="exito" role="status">
              Guardamos tu elección.
            </Aviso>
          ) : (
            <Aviso tono="error">{actionData.campos?.frecuencia ?? actionData.error}</Aviso>
          ))}
        <OpcionesDeAvisos categoria={categoria} frecuencia={frecuencia} />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar
        </Boton>
      </Form>
    </MarcoCuenta>
  );
}
