import { crearLimite, ErrorDeApp } from "../../../server/nucleo";
import type { Route } from "./+types/cv-compra-archivo";
import { descargaDelCandidato, entrarComoCandidato } from "./acceso.server";
import { idDeCompra } from "./compra-cv.server";

// RF-13 · El PDF que compró. Lo entrega el Worker, solo a su dueño y con el pago confirmado.

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, usuario, encabezados } = await entrarComoCandidato(request, env);
  try {
    const id = idDeCompra(params);
    // Hacer un PDF cuesta: el tope es por persona, como al postularse.
    await crearLimite(env.LIMITE_POSTULAR, "descargar-cv")(usuario.id);
    const { bytes, nombre } = await descargaDelCandidato(env, {
      sesion,
      usuario,
      encabezados,
    }).archivo(id);
    encabezados.set("Content-Type", "application/pdf");
    encabezados.set("X-Content-Type-Options", "nosniff");
    encabezados.set("Content-Disposition", `attachment; filename="${nombre}"`);
    return new Response(new Uint8Array(bytes), { headers: encabezados });
  } catch (error) {
    // Es un enlace: con un error, el navegador enseña el texto tal cual.
    if (!(error instanceof ErrorDeApp)) throw error;
    encabezados.set("Content-Type", "text/plain; charset=utf-8");
    return new Response(error.mensajeParaUsuario, { status: error.estado, headers: encabezados });
  }
}
