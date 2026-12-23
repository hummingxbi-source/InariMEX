import { data, Outlet, type ShouldRevalidateFunctionArgs } from "react-router";
import { servicioDeEmpresa } from "../../../server/dominios/empresa";
import type { DatosPanel } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/marco";
import { encabezadosPrivados, entrarComoEmpresa } from "./acceso.server";

// Envuelve todas las pantallas de /empresa (D-076). Solo carga lo que el menú necesita: nombre de
// la empresa y rol. Sin empresa (registro) regresa null y cada pantalla decide a dónde ir.

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  const empresa = await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id);
  const panel: DatosPanel = empresa ? { empresa: empresa.nombreComercial, rol: empresa.rol } : null;
  return data({ panel }, { headers: encabezados });
}

/**
 * El nombre y el rol solo cambian al guardar algo (registrar la empresa, editar el perfil, aceptar
 * una invitación): no se vuelve a pedir en cada clic del menú.
 */
export function shouldRevalidate({
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return formMethod ? defaultShouldRevalidate : false;
}

export default function MarcoDeEmpresa() {
  return <Outlet />;
}
