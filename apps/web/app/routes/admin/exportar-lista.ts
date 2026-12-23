import { esquemaLista } from "@inarimex/esquemas";
import { redirect } from "react-router";
import { servicioDeExportar } from "../../../server/dominios/plataforma";
import { NoAutenticado, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/exportar-lista";
import { entrarComoAdmin, errorDeCarga } from "./acceso.server";

// Descarga una lista en CSV (RF-85). Es POST para que un enlace no pueda dispararla.

const PAGINA = "/admin/exportar";

/** Quien llega aquí con un enlace, o después de volver a entrar, va a la página. */
export function loader() {
  return redirect(PAGINA);
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | undefined;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const lista = esquemaLista.parse(params.lista);
    const { nombre, contenido } = await servicioDeExportar(acceso.sesion, env).csv(lista);
    encabezados.set("Content-Type", "text/csv; charset=utf-8");
    encabezados.set("Content-Disposition", `attachment; filename="${nombre}"`);
    encabezados.set("X-Content-Type-Options", "nosniff");
    return new Response(contenido, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    if (error instanceof NoAutenticado) return errorDeCarga(error);
    console.error("exportar", error instanceof Error ? error.name : "desconocido");
    return redirect(`${PAGINA}?error=1`, { headers: encabezados });
  }
}
