import { esquemaDescargarDatos } from "@inarimex/esquemas";
import { redirect } from "react-router";
import { servicioDeCuenta } from "../../../server/dominios/plataforma";
import {
  DemasiadasPeticiones,
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import type { Route } from "./+types/datos-archivo";
import { entrarAMiCuenta, siYaNoHayCuenta } from "./acceso.server";

// Entrega el archivo de "Descargar mis datos" (RF-06). Es POST para que un enlace no lo dispare.

const PAGINA = "/cuenta/datos";

export function loader() {
  return redirect(PAGINA);
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | undefined;
  try {
    verificarOrigen(request);
    const acceso = await entrarAMiCuenta(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaDescargarDatos, datosDeFormulario(await request.formData()));
    const texto = await servicioDeCuenta(acceso.sesion, env).descargarDatos(datos);
    encabezados.set("Content-Type", "text/plain; charset=utf-8");
    encabezados.set("Content-Disposition", 'attachment; filename="mis-datos-inarimex.txt"');
    encabezados.set("X-Content-Type-Options", "nosniff");
    return new Response(texto, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    siYaNoHayCuenta(error, request);
    let motivo = "fallo";
    if (error instanceof EntradaInvalida) motivo = "contrasena";
    else if (error instanceof DemasiadasPeticiones) motivo = "espera";
    else console.error("descargar_datos", error instanceof Error ? error.name : "desconocido");
    return redirect(`${PAGINA}?error=${motivo}`, encabezados ? { headers: encabezados } : {});
  }
}
