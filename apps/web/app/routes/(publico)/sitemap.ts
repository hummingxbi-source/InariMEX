import { mapaDelSitio, servicioDeEmpleos } from "../../../server/dominios/plataforma";
import { ipDe } from "../../../server/nucleo";
import type { Route } from "./+types/sitemap";
import { origenPublico, siVaMuyRapido } from "./empleos.server";

// RF-94 · /sitemap.xml: las páginas públicas que hay hoy.
export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const sectores = await servicioDeEmpleos(env).mapa(ipDe(request)).catch(siVaMuyRapido);
  return new Response(mapaDelSitio(sectores, origenPublico(request, env)), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
