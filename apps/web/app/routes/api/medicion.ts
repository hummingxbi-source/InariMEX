import { anotarMedicion } from "../../../server/dominios/plataforma";
import { aRespuesta, ipDe, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/medicion";

// Velocidad y errores que manda el navegador de cada visita (RNF-10, RNF-53, D-126). Sin sesión:
// también se mide a quien no tiene cuenta. No se guarda quién fue.

const LARGO_MAXIMO = 8 * 1024;

export async function action({ request, context }: Route.ActionArgs) {
  const estado = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  try {
    verificarOrigen(request);
    if (Number(request.headers.get("Content-Length") ?? 0) > LARGO_MAXIMO) return estado(413);
    const cuerpo = await request.text();
    return estado(
      (await anotarMedicion(context.cloudflare.env, cuerpo, ipDe(request))) ? 204 : 400,
    );
  } catch (error) {
    return aRespuesta(error);
  }
}
