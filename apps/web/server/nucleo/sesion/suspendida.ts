import { leerEntorno } from "../entorno";
import { clienteDeUsuario } from "../supabase/usuario";
import { cookieDeCierre, leerSesion, type Sesion } from "./sesion";

/** Lo que contesta `revisar_cuenta_activa()` cuando el token ya no debe servir. */
const YA_NO_VALE = new Set(["cuenta_suspendida", "sesion_cerrada"]);

type EstaSuspendida = (sesion: Sesion, env: object) => Promise<boolean>;

async function preguntarALaBase(sesion: Sesion, env: object): Promise<boolean> {
  const { error } = await clienteDeUsuario(sesion, env).rpc("revisar_cuenta_activa");
  return YA_NO_VALE.has(error?.hint ?? "");
}

/**
 * La base rechaza todo lo que pida una cuenta suspendida (D-092) o una sesión que ya se cerró desde
 * otro lado (D-165), y las pantallas lo ven como una falla. Aquí se cierra su sesión y se le manda a entrar. Solo se pregunta cuando la respuesta ya
 * salió mal, así que las peticiones normales no pagan nada.
 */
export async function cerrarSiEstaSuspendida(
  request: Request,
  respuesta: Response,
  env: object,
  estaSuspendida: EstaSuspendida = preguntarALaBase,
): Promise<Response> {
  if (respuesta.status !== 401 && respuesta.status < 500) return respuesta;
  try {
    const sesion = await leerSesion(request, leerEntorno(env).SESION_SECRETO);
    if (!sesion || !(await estaSuspendida(sesion, env))) return respuesta;
  } catch {
    return respuesta;
  }
  // Las navegaciones dentro de la app esperan datos y no pueden seguir esta redirección: ahí solo se
  // cierra la sesión, y el siguiente paso ya la manda a entrar.
  if (new URL(request.url).pathname.endsWith(".data")) {
    const cerrada = new Response(respuesta.body, respuesta);
    cerrada.headers.append("Set-Cookie", cookieDeCierre());
    return cerrada;
  }
  await respuesta.body?.cancel();
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/entrar",
      "Set-Cookie": cookieDeCierre(),
      "Cache-Control": "no-store",
    },
  });
}
