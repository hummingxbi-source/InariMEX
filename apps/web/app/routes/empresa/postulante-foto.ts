import { esquemaIdVacante } from "@inarimex/esquemas";
import { servicioDePostulantes } from "../../../server/dominios/empresa";
import { aRespuesta, NoEncontrado } from "../../../server/nucleo";
import type { Route } from "./+types/postulante-foto";
import { entrarComoEmpresa, idDeVacante } from "./acceso.server";

// RF-41 · La foto del postulante para la empresa. El navegador nunca la pide a Supabase: la sirve
// el Worker, solo de una postulación a una vacante de la empresa de la sesión. Storage repite la
// regla con su política (D-028): sin postulación vigente no hay foto.

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
    const postulacion = esquemaIdVacante.safeParse(params.postulacionId);
    if (!postulacion.success) throw new NoEncontrado();
    const foto = await servicioDePostulantes(sesion, env).foto(
      usuario.id,
      idDeVacante(params),
      postulacion.data,
    );
    encabezados.set("Content-Type", foto.tipoMime === "image/jpeg" ? "image/jpeg" : "image/webp");
    encabezados.set("X-Content-Type-Options", "nosniff");
    encabezados.set("Content-Disposition", "inline");
    return new Response(foto.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    return aRespuesta(error);
  }
}
