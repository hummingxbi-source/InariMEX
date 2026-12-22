import { data, redirect } from "react-router";
import { z } from "zod";
import { destinoTrasEntrar, reglasPlataforma } from "../../../server/dominios/plataforma";
import {
  autorizar,
  cookieDeCierre,
  errorDeFormulario,
  NoAutenticado,
  NoEncontrado,
  obtenerSesion,
  Prohibido,
  type Regla,
  type Sesion,
  type Usuario,
} from "../../../server/nucleo";

// Entrada común de las rutas de administración (Parte C). Mismo patrón que candidato y empresa.

export type AccesoAdmin = { usuario: Usuario; sesion: Sesion; encabezados: Headers };

export const RUTA_SEGUNDO_FACTOR = "/admin/segundo-factor";

/**
 * Sin sesión manda a /entrar; con otro rol, a su propio inicio; a un administrador que solo puso
 * su contraseña, a escribir su código.
 */
export async function entrarComoAdmin(
  request: Request,
  env: object,
  regla: Regla<undefined> = reglasPlataforma.panel,
): Promise<AccesoAdmin> {
  const { sesion, setCookie } = await obtenerSesion(request, env);
  const encabezados = new Headers({ "Cache-Control": "private, no-store" });
  if (setCookie) encabezados.append("Set-Cookie", setCookie);

  try {
    const usuario = autorizar(sesion, regla);
    if (!sesion) throw new NoAutenticado();
    return { usuario, sesion, encabezados };
  } catch (error) {
    const siguiente = encodeURIComponent(new URL(request.url).pathname);
    if (error instanceof NoAutenticado) {
      throw redirect(`/entrar?siguiente=${siguiente}`, { headers: encabezados });
    }
    if (error instanceof Prohibido && sesion) {
      const destino =
        sesion.rol === "admin"
          ? `${RUTA_SEGUNDO_FACTOR}?siguiente=${siguiente}`
          : destinoTrasEntrar(sesion.rol);
      throw redirect(destino, { headers: encabezados });
    }
    throw error;
  }
}

const esquemaId = z.uuid();

/** Id de la empresa que viene en la URL. Si no es un UUID, es "no encontrado" (404). */
export function idDeEmpresa(params: { id?: string }): string {
  const resultado = esquemaId.safeParse(params.id);
  if (!resultado.success) throw new NoEncontrado();
  return resultado.data;
}

/** Error de un loader: si la sesión ya no sirve, la cierra y manda a entrar otra vez. */
export function errorDeCarga(error: unknown): never {
  if (error instanceof NoAutenticado) {
    throw redirect("/entrar?siguiente=%2Fadmin", {
      headers: { "Set-Cookie": cookieDeCierre(), "Cache-Control": "private, no-store" },
    });
  }
  if (error instanceof NoEncontrado) {
    throw data(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  throw error;
}

/** Respuesta de error de una action, conservando la cookie renovada. */
export function errorConEncabezados(error: unknown, encabezados: Headers | null) {
  if (error instanceof Response) throw error;
  if (error instanceof NoAutenticado) errorDeCarga(error);
  const respuesta = errorDeFormulario(error);
  const unidos = new Headers(respuesta.init?.headers);
  encabezados?.forEach((valor, clave) => {
    unidos.append(clave, valor);
  });
  return data(respuesta.data, { status: respuesta.init?.status ?? 500, headers: unidos });
}

/** Encabezados de las páginas de administración: nunca en caché y con la cookie renovada. */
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
