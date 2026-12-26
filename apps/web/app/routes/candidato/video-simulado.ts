import { esquemaIdVideo, TAMANO_MAXIMO_VIDEO } from "@inarimex/esquemas";
import { recibirVideoSimulado, servicioDeVideo } from "../../../server/dominios/candidato";
import { EntradaInvalida, NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/video-simulado";
import { entrarComoCandidato, errorConEncabezados } from "./acceso.server";

// Solo en local (D-140): recibe el video en lugar de Cloudflare Stream. Lo revisa y lo tira. Se borra
// cuando exista el servicio de C.

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const uid = esquemaIdVideo.safeParse(params.uid);
    if (!servicioDeVideo(env) || !uid.success) throw new NoEncontrado();
    const archivo = (await request.formData()).get("file");
    if (
      !(archivo instanceof Blob) ||
      archivo.size === 0 ||
      archivo.size > TAMANO_MAXIMO_VIDEO ||
      !archivo.type.startsWith("video/")
    ) {
      throw new EntradaInvalida({ file: "Ese archivo no es un video que podamos recibir" });
    }
    if (!recibirVideoSimulado(uid.data, acceso.usuario.id)) throw new NoEncontrado();
    return new Response(null, { status: 200, headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}
