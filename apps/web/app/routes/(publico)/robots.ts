import { reglasParaBuscadores } from "../../../server/dominios/plataforma";
import type { Route } from "./+types/robots";
import { origenPublico } from "./empleos.server";

// RF-94 · /robots.txt: qué pueden registrar los buscadores.
export function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  return new Response(reglasParaBuscadores(env.AMBIENTE, origenPublico(request, env)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
