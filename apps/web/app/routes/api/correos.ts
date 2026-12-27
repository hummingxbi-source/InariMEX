import { recibirAvisoDeCorreo } from "../../../server/dominios/plataforma";
import type { Route } from "./+types/correos";

// Webhook de Resend: correos que rebotaron o que alguien marcó como no deseados (RF-60, D-122).
// El permiso es la firma. Si algo falla de nuestro lado responde 500 y Resend lo vuelve a mandar.

const LARGO_MAXIMO = 64 * 1024;

export async function action({ request, context }: Route.ActionArgs) {
  const estado = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (Number(request.headers.get("Content-Length") ?? 0) > LARGO_MAXIMO) return estado(413);
  const aceptado = await recibirAvisoDeCorreo(
    context.cloudflare.env,
    request.headers,
    await request.text(),
  );
  return estado(aceptado ? 204 : 400);
}
