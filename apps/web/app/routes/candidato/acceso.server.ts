import { data, redirect } from "react-router";
import { reglasCandidato } from "../../../server/dominios/candidato";
import { destinoTrasEntrar } from "../../../server/dominios/plataforma";
import {
  autorizar,
  errorDeFormulario,
  NoAutenticado,
  obtenerSesion,
  Prohibido,
  type Sesion,
  type Usuario,
} from "../../../server/nucleo";

/**
 * Entrada común de las rutas del candidato (Parte A):
 *   1. lee la sesión (y la renueva si hace falta),
 *   2. llama a `autorizar` con la regla del CV,
 *   3. sin sesión manda a /entrar; con otro rol, a su propio inicio.
 * Devuelve los encabezados que la ruta debe mandar: `no-store` y, si se renovó, la cookie nueva.
 */
export async function entrarComoCandidato(
  request: Request,
  env: object,
): Promise<{ usuario: Usuario; sesion: Sesion; encabezados: Headers }> {
  const { sesion, setCookie } = await obtenerSesion(request, env);
  const encabezados = new Headers({ "Cache-Control": "private, no-store" });
  if (setCookie) encabezados.append("Set-Cookie", setCookie);

  try {
    const usuario = autorizar(sesion, reglasCandidato.miCv);
    // autorizar ya garantizó la sesión; se repite para que TypeScript lo sepa.
    if (!sesion) throw new NoAutenticado();
    return { usuario, sesion, encabezados };
  } catch (error) {
    if (error instanceof NoAutenticado) {
      const { pathname } = new URL(request.url);
      throw redirect(`/entrar?siguiente=${encodeURIComponent(pathname)}`, {
        headers: encabezados,
      });
    }
    if (error instanceof Prohibido && sesion) {
      throw redirect(destinoTrasEntrar(sesion.rol), { headers: encabezados });
    }
    throw error;
  }
}

/** Respuesta de error de una action del candidato, conservando la cookie renovada. */
export function errorConEncabezados(error: unknown, encabezados: Headers | null) {
  // Los redirect que lanza entrarComoCandidato se dejan pasar tal cual.
  if (error instanceof Response) throw error;
  const respuesta = errorDeFormulario(error);
  const unidos = new Headers(respuesta.init?.headers);
  encabezados?.forEach((valor, clave) => {
    unidos.append(clave, valor);
  });
  return data(respuesta.data, { status: respuesta.init?.status ?? 500, headers: unidos });
}

/** Encabezados de las páginas del candidato: nunca en caché y con la cookie renovada. */
export function encabezadosPrivados({
  loaderHeaders,
  actionHeaders,
}: {
  loaderHeaders: Headers;
  actionHeaders: Headers;
}) {
  const unidos = new Headers({ "Cache-Control": "private, no-store" });
  for (const origen of [loaderHeaders, actionHeaders]) {
    for (const cookie of origen.getSetCookie()) unidos.append("Set-Cookie", cookie);
  }
  return unidos;
}

/**
 * Clave del borrador local de un paso (RF-10). Sale de la cuenta, sin exponer su id: así otra
 * persona que entre en el mismo dispositivo no ve el borrador de la anterior.
 */
export async function claveDeBorrador(usuarioId: string, paso: string): Promise<string> {
  const huella = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`borrador:${usuarioId}`),
  );
  const hex = Array.from(new Uint8Array(huella).slice(0, 8), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex}:${paso}`;
}

/** El formulario pidió respuesta con datos (envío en segundo plano) y no una redirección. */
export const quiereDatos = (formulario: FormData) => formulario.get("respuesta") === "datos";
