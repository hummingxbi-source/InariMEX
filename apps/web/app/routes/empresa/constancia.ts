import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { aRespuesta } from "../../../server/nucleo";
import type { Route } from "./+types/constancia";
import { entrarComoEmpresa } from "./acceso.server";

// RF-95 · El dueño descarga la constancia que subió. No recibe ids: es la de su propia empresa.

const EXTENSION: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
    const archivo = await servicioDeVerificacion(sesion, env).constancia(usuario.id);
    const extension = EXTENSION[archivo.tipoMime];
    encabezados.set("Content-Type", extension ? archivo.tipoMime : "application/octet-stream");
    encabezados.set("X-Content-Type-Options", "nosniff");
    // Siempre como descarga: un archivo que subió alguien no se abre dentro de la app.
    encabezados.set(
      "Content-Disposition",
      `attachment; filename="constancia-fiscal.${extension ?? "bin"}"`,
    );
    return new Response(archivo.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    return aRespuesta(error);
  }
}
