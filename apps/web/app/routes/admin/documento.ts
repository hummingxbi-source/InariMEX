import { servicioDeVerificaciones } from "../../../server/dominios/plataforma";
import { aRespuesta, NoAutenticado } from "../../../server/nucleo";
import type { Route } from "./+types/documento";
import { entrarComoAdmin, errorDeCarga, idDeEmpresa } from "./acceso.server";

// INE y constancia de una empresa en revisión. Se ven en el navegador, no se descargan, para que no
// queden copias en la computadora de quien revisa.

const SE_PUEDE_VER = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { sesion, encabezados } = await entrarComoAdmin(request, env);
    const archivo = await servicioDeVerificaciones(sesion, env).documento(
      idDeEmpresa(params),
      params.documento,
    );
    const seguro = SE_PUEDE_VER.includes(archivo.tipoMime);
    encabezados.set("Content-Type", seguro ? archivo.tipoMime : "application/octet-stream");
    encabezados.set("Content-Disposition", seguro ? "inline" : "attachment");
    encabezados.set("X-Content-Type-Options", "nosniff");
    return new Response(archivo.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    if (error instanceof NoAutenticado) return errorDeCarga(error);
    return aRespuesta(error);
  }
}
