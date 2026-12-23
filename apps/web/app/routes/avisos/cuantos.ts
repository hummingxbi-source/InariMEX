import { servicioDeAvisos } from "../../../server/dominios/plataforma";
import { entrarAMiCuenta } from "../cuenta/acceso.server";
import type { Route } from "./+types/cuantos";

// RF-61 · Cuántos avisos sin leer hay, para la campana. Sin sesión son cero: la campana no manda a
// nadie a entrar ni tumba la pantalla donde está.
export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { sesion, encabezados } = await entrarAMiCuenta(request, env);
    const cuantos = await servicioDeAvisos(sesion, env).sinLeer();
    return Response.json({ cuantos }, { headers: encabezados });
  } catch (error) {
    if (!(error instanceof Response)) console.error("avisos_sin_contar", error);
    return Response.json({ cuantos: 0 }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
