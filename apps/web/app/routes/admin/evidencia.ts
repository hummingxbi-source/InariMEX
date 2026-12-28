import { servicioDeReportes } from "../../../server/dominios/plataforma";
import { aRespuesta, NoAutenticado } from "../../../server/nucleo";
import type { Route } from "./+types/evidencia";
import { entrarComoAdmin, errorDeCarga, idDeRuta } from "./acceso.server";

// Una foto de un reporte. Se ve en el navegador, no se descarga, y queda en la bitácora quién la abrió.

const SE_PUEDE_VER = ["image/jpeg", "image/png", "image/webp"];

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { sesion, encabezados } = await entrarComoAdmin(request, env);
    const foto = await servicioDeReportes(sesion, env).evidencia(
      idDeRuta(params),
      idDeRuta({ id: params.archivo }),
    );
    const seguro = SE_PUEDE_VER.includes(foto.tipoMime);
    encabezados.set("Content-Type", seguro ? foto.tipoMime : "application/octet-stream");
    encabezados.set("Content-Disposition", seguro ? "inline" : "attachment");
    encabezados.set("X-Content-Type-Options", "nosniff");
    return new Response(foto.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    if (error instanceof NoAutenticado) return errorDeCarga(error);
    return aRespuesta(error);
  }
}
