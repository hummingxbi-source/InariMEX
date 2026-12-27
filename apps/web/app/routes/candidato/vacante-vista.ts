import { esquemaIdVacante } from "@inarimex/esquemas";
import { NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/vacante-vista";
import { alAbrirVacante, entrarComoCandidato, errorConEncabezados } from "./acceso.server";

// D-136 · Cuenta que el candidato vio la vacante, para las estadísticas de la empresa. Es una action
// porque un GET no cambia datos (CONTRIBUTING 7.10). La llama el detalle al abrirse.

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const id = esquemaIdVacante.safeParse(params.id);
    if (!id.success) throw new NoEncontrado();
    await alAbrirVacante(env, acceso).anotarVista(id.data);
    return new Response(null, { status: 204, headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}
