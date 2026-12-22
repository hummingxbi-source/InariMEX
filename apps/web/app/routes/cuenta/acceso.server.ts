import { data, redirect } from "react-router";
import { destinoTrasEntrar, reglasPlataforma } from "../../../server/dominios/plataforma";
import {
  autorizar,
  cookieDeCierre,
  errorDeFormulario,
  NoAutenticado,
  obtenerSesion,
  Prohibido,
  type Sesion,
} from "../../../server/nucleo";

// Entrada de las pantallas de la cuenta que comparten candidato y empresa (Parte C).

const aEntrar = (request: Request) =>
  `/entrar?siguiente=${encodeURIComponent(new URL(request.url).pathname)}`;

/** Sin sesión manda a /entrar; a un administrador, a su panel. */
export async function entrarAMiCuenta(
  request: Request,
  env: object,
): Promise<{ sesion: Sesion; encabezados: Headers }> {
  const { sesion, setCookie } = await obtenerSesion(request, env);
  const encabezados = new Headers({ "Cache-Control": "private, no-store" });
  if (setCookie) encabezados.append("Set-Cookie", setCookie);
  try {
    autorizar(sesion, reglasPlataforma.miCuenta);
    if (!sesion) throw new NoAutenticado();
    return { sesion, encabezados };
  } catch (error) {
    if (error instanceof NoAutenticado) throw redirect(aEntrar(request), { headers: encabezados });
    if (error instanceof Prohibido && sesion) {
      throw redirect(destinoTrasEntrar(sesion.rol), { headers: encabezados });
    }
    throw error;
  }
}

/** La cookie sigue viva pero la cuenta ya no existe: se cierra para no dar vueltas. */
export function siYaNoHayCuenta(error: unknown, request: Request) {
  if (error instanceof NoAutenticado) {
    throw redirect(aEntrar(request), { headers: { "Set-Cookie": cookieDeCierre() } });
  }
}

/** Respuesta de error de una action, conservando la cookie renovada. */
export function errorDeCuenta(error: unknown, request: Request, encabezados: Headers) {
  siYaNoHayCuenta(error, request);
  const respuesta = errorDeFormulario(error);
  return data(respuesta.data, { status: respuesta.init?.status ?? 500, headers: encabezados });
}
