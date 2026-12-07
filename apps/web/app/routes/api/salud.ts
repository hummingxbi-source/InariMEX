import type { Route } from "./+types/salud";

// Revisión de vida para monitoreo y para comprobar cada despliegue.
export function loader({ context }: Route.LoaderArgs) {
  return Response.json(
    { ok: true, ambiente: context.cloudflare.env.AMBIENTE },
    { headers: { "Cache-Control": "no-store" } },
  );
}
