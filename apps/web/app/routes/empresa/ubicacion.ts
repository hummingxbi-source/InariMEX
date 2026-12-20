import { esquemaDomicilio } from "@inarimex/esquemas";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/ubicacion";
import { entrarComoEmpresa, errorConEncabezados } from "./acceso.server";

// D-074 · Centra el mapa del domicilio: recibe calle, municipio y código postal y responde el punto,
// o null si no lo encuentra. Lo pide el mapa una vez, cuando la persona termina de escribir. Solo el
// dueño (el servicio lo revisa); la búsqueda la hace el Worker, nunca el navegador.

const esquemaBusqueda = esquemaDomicilio.pick({ domicilio: true, municipio: true, cp: true });

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaBusqueda, datosDeFormulario(await request.formData()));
    const punto = await servicioDeVerificacion(acceso.sesion, env).ubicar(acceso.usuario.id, datos);
    return Response.json({ punto }, { headers: encabezados });
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    return Response.json({ punto: null, error: r.data.error }, r.init ?? undefined);
  }
}
