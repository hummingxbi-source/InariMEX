import { servicioDeFacturas } from "../../../server/dominios/empresa";
import { aRespuesta, NoEncontrado } from "../../../server/nucleo";
import type { Route } from "./+types/factura";
import { entrarComoEmpresa } from "./acceso.server";

// EMPRESA-CIERRE 5.3 · El dueño descarga el PDF o el XML de una de sus facturas. El Worker los sirve
// desde el bucket privado; el navegador nunca los pide a Supabase. Si la factura aún no está lista
// (sin archivo) o no es de su organización, es "no encontrada" (no se revela).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { id, tipo } = params;
    if (!id || !UUID.test(id) || (tipo !== "pdf" && tipo !== "xml")) throw new NoEncontrado();
    const { sesion, encabezados } = await entrarComoEmpresa(request, env);
    const archivo = await servicioDeFacturas(sesion, env).archivo(id, tipo);
    encabezados.set("Content-Type", tipo === "pdf" ? "application/pdf" : "application/xml");
    encabezados.set("X-Content-Type-Options", "nosniff");
    encabezados.set("Content-Disposition", `attachment; filename="factura-${id}.${tipo}"`);
    return new Response(archivo.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    return aRespuesta(error);
  }
}
