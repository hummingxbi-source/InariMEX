import type { Route } from "./+types/mensajes-sin-leer";
import { entrarComoCandidato, mensajesDelCandidato } from "./acceso.server";

// RF-115 · Cuántos mensajes de empresas no ha leído, para la pestaña "Postulaciones". Si la base falla
// son cero: el número no tumba la pantalla donde está.
export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  let cuantos = 0;
  try {
    cuantos = await mensajesDelCandidato(env, acceso).sinLeer();
  } catch (error) {
    console.error("mensajes_sin_contar", error);
  }
  return Response.json({ cuantos }, { headers: acceso.encabezados });
}
