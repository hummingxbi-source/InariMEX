import { servicioDeVideo } from "../../../server/dominios/plataforma";
import { aRespuesta, datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { entrarComoCandidato } from "../candidato/acceso.server";
import type { Route } from "./+types/subir";
import { esquemaSubirVideo } from "./esquemas.server";

// RF-35 · Lo llama `subirVideo` (features/video), no una pantalla. Dos pasos: pedir a dónde mandar
// el archivo y confirmar que llegó. El archivo nunca pasa por aquí: va directo a Stream.

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  try {
    verificarOrigen(request);
    const { sesion, encabezados } = await entrarComoCandidato(request, env);
    const datos = validar(esquemaSubirVideo, datosDeFormulario(await request.formData()));
    const servicio = servicioDeVideo(sesion, env);
    const resultado =
      datos.paso === "pedir"
        ? await servicio.pedirSubida(datos.vacanteId)
        : { tipo: await servicio.confirmar(datos.uid) };
    return Response.json(resultado, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    return aRespuesta(error);
  }
}
