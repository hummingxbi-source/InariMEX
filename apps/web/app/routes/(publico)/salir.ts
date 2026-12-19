import { redirect } from "react-router";
import { servicioDeAcceso } from "../../../server/dominios/plataforma";
import { aRespuesta, cookieDeCierre, obtenerSesion, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/salir";

// Cerrar sesión cambia datos: solo con POST (ARQUITECTURA 9.4).
export function loader() {
  return redirect("/");
}

export async function action({ request, context }: Route.ActionArgs) {
  try {
    verificarOrigen(request);
    const env = context.cloudflare.env;
    const { sesion } = await obtenerSesion(request, env);
    if (sesion) await servicioDeAcceso(env, new URL(request.url).origin).salir(sesion);
    return redirect("/entrar", { headers: { "Set-Cookie": cookieDeCierre() } });
  } catch (error) {
    return aRespuesta(error);
  }
}
