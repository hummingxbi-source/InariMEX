import type { Route } from "./+types/mensajes-sin-leer";
import { entrarComoCandidato, mensajesDelCandidato } from "./acceso.server";

// RF-115 · Cuántos mensajes de empresas no ha leído, para la pestaña "Postulaciones". Si algo falla son
// cero: el número no tumba la pantalla donde está (igual que la campana).
export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const acceso = await entrarComoCandidato(request, env);
    const cuantos = await mensajesDelCandidato(env, acceso).sinLeer();
    return Response.json({ cuantos }, { headers: acceso.encabezados });
  } catch (error) {
    if (!(error instanceof Response)) console.error("mensajes_sin_contar", error);
    return Response.json({ cuantos: 0 }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
