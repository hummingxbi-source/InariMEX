import { recibirEnSimulador, verEnSimulador } from "../../../server/dominios/plataforma";
import { verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/simulador";
import { esquemaUidDeVideo } from "./esquemas.server";

// Solo en local: hace de Cloudflare Stream, que recibe y entrega los videos. En staging y producción
// siempre responde 404.

function uidDe(params: { uid: string }): string {
  const uid = esquemaUidDeVideo.safeParse(params.uid);
  if (!uid.success) throw new Response(null, { status: 404 });
  return uid.data;
}

export async function loader({ context, params }: Route.LoaderArgs) {
  return verEnSimulador(context.cloudflare.env, uidDe(params));
}

export async function action({ request, context, params }: Route.ActionArgs) {
  verificarOrigen(request);
  return recibirEnSimulador(context.cloudflare.env, uidDe(params), request);
}
