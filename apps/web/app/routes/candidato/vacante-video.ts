import { esquemaFiltrosVacantes } from "@inarimex/esquemas";
import { crearLimite, NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/vacante-video";
import {
  buscarVacantesDelCandidato,
  entrarComoCandidato,
  errorConEncabezados,
  postulacionesDelCandidato,
} from "./acceso.server";

// RF-35 · Pide dónde subir el video de una postulación. El video va directo del navegador al servicio:
// nunca pasa por aquí (ADR-008). Una vacante que no pide video, o sin servicio de video, da 404.

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    await crearLimite(env.LIMITE_POSTULAR, "video")(acceso.usuario.id);
    const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
    const { vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
    const v = vacantes.find((x) => x.id === params.id);
    const subida = v && (await postulacionesDelCandidato(env, acceso).prepararVideo(v));
    if (!subida) throw new NoEncontrado();
    return Response.json(subida, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}
