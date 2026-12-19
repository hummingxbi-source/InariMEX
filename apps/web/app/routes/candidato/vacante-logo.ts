import { esquemaIdVacante } from "@inarimex/esquemas";
import { logoDeVacante, reglasEmpresa } from "../../../server/dominios/empresa";
import { aRespuesta, autorizar, NoEncontrado } from "../../../server/nucleo";
import type { Route } from "./+types/vacante-logo";
import { entrarComoCandidato } from "./acceso.server";

// El logo de la empresa de una vacante que ve el candidato (sin darle el id de la empresa). Lo sirve el Worker (el navegador
// nunca habla con Supabase) y se puede guardar un día en el celular: casi nunca cambia.

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { sesion, encabezados } = await entrarComoCandidato(request, env);
    autorizar(sesion, reglasEmpresa.verVacantesPublicadas);
    const id = esquemaIdVacante.safeParse(params.id);
    if (!id.success) throw new NoEncontrado();
    const logo = await logoDeVacante(sesion, env, id.data);
    if (!logo) throw new NoEncontrado();
    encabezados.set("Content-Type", logo.tipoMime === "image/png" ? "image/png" : "image/webp");
    encabezados.set("Cache-Control", "private, max-age=86400");
    encabezados.set("X-Content-Type-Options", "nosniff");
    return new Response(logo.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    return aRespuesta(error);
  }
}
