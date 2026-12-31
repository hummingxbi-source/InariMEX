import { revisionCompleta } from "../../../server/dominios/plataforma";
import { aRespuesta, ipDe } from "../../../server/nucleo";
import type { Route } from "./+types/salud-completa";

// Para un servicio que vigile la app desde fuera (RNF-20, D-174). A diferencia de /api/salud, revisa la
// base y que las tareas programadas corran: 503 si algo está detenido. No dice más que sí o no.
export async function loader({ request, context }: Route.LoaderArgs) {
  try {
    const revision = await revisionCompleta(context.cloudflare.env, ipDe(request));
    return Response.json(revision, {
      status: revision.ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return aRespuesta(error);
  }
}
