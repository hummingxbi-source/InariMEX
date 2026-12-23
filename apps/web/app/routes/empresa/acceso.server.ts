import { esquemaIdEquipo, esquemaIdSucursal, esquemaIdVacante } from "@inarimex/esquemas";
import { data, redirect } from "react-router";
import {
  type MiEmpresa,
  reglasEmpresa,
  SinEmpresa,
  servicioDeEmpresa,
} from "../../../server/dominios/empresa";
import { destinoTrasEntrar } from "../../../server/dominios/plataforma";
import {
  autorizar,
  errorDeFormulario,
  NoAutenticado,
  NoEncontrado,
  obtenerSesion,
  PERMISOS_POR_DEFECTO,
  Prohibido,
  type Sesion,
  type Usuario,
} from "../../../server/nucleo";

// Entrada común de las rutas de la empresa (Parte B). Mismo patrón que la del candidato
// (app/routes/candidato/acceso.server.ts). PENDIENTE (C): mover a server/nucleo lo que se repite.

export type AccesoEmpresa = { usuario: Usuario; sesion: Sesion; encabezados: Headers };

/**
 *   1. lee la sesión (y la renueva si hace falta),
 *   2. llama a `autorizar` con la regla de la empresa,
 *   3. sin sesión manda a /entrar; con otro rol, a su propio inicio.
 */
export async function entrarComoEmpresa(request: Request, env: object): Promise<AccesoEmpresa> {
  const { sesion, setCookie } = await obtenerSesion(request, env);
  const encabezados = new Headers({ "Cache-Control": "private, no-store" });
  if (setCookie) encabezados.append("Set-Cookie", setCookie);

  try {
    const usuario = autorizar(sesion, reglasEmpresa.miEmpresa);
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

/** La empresa de la sesión. Si todavía no la registra, manda al primer ingreso (/empresa/empezar). */
export async function empresaDeLaSesion(acceso: AccesoEmpresa, env: object): Promise<MiEmpresa> {
  const empresa = await servicioDeEmpresa(acceso.sesion, env).obtenerMia(acceso.usuario.id);
  if (!empresa) throw redirect("/empresa/empezar", { headers: acceso.encabezados });
  return empresa;
}

/** Id de la vacante que viene en la URL. Si no es un UUID, es "no encontrada" (404). */
export function idDeVacante(params: { id?: string }): string {
  const resultado = esquemaIdVacante.safeParse(params.id);
  if (!resultado.success) throw new NoEncontrado();
  return resultado.data;
}

/** Id del sucursal que viene en la URL. Si no es un UUID, es "no encontrado" (404). */
export function idDeSucursal(params: { id?: string }): string {
  const resultado = esquemaIdSucursal.safeParse(params.id);
  if (!resultado.success) throw new NoEncontrado();
  return resultado.data;
}

/** Id de una persona, invitación o solicitud. Si no es un UUID, es "no encontrado" (404). */
export function idDeEquipo(valor: unknown): string {
  const resultado = esquemaIdEquipo.safeParse(valor);
  if (!resultado.success) throw new NoEncontrado();
  return resultado.data;
}

/** Errores de un loader: "no encontrada" es 404 y "sin empresa" lleva al primer ingreso. */
export function errorDeCarga(error: unknown, encabezados: Headers): never {
  if (error instanceof Response) throw error;
  if (error instanceof NoEncontrado) throw data(null, { status: 404, headers: encabezados });
  if (error instanceof SinEmpresa) throw redirect("/empresa/empezar", { headers: encabezados });
  // Alguien del equipo abrió una pantalla que solo es del dueño.
  if (error instanceof Prohibido) throw redirect("/empresa", { headers: encabezados });
  throw error;
}

/** Respuesta de error de una action de la empresa, conservando la cookie renovada. */
export function errorConEncabezados(error: unknown, encabezados: Headers | null) {
  if (error instanceof Response) throw error;
  if (error instanceof SinEmpresa) {
    throw redirect("/empresa/empezar", { headers: encabezados ?? undefined });
  }
  const respuesta = errorDeFormulario(error);
  const unidos = new Headers(respuesta.init?.headers);
  encabezados?.forEach((valor, clave) => {
    unidos.append(clave, valor);
  });
  return data(respuesta.data, { status: respuesta.init?.status ?? 500, headers: unidos });
}

/**
 * Encabezados de las páginas de la empresa: nunca en caché, con la cookie renovada y con la
 * ubicación permitida solo para nuestro propio sitio.
 *
 * Por qué en todas y no solo en el domicilio: Permissions-Policy se lee una sola vez, cuando se
 * carga el documento. La app cambia de pantalla sin recargar, así que quien llega al domicilio
 * desde "Tu empresa" sigue con el documento de esa página; si ahí la ubicación estaba apagada,
 * "Usar mi ubicación" fallaba siempre (D-101). Cámara y micrófono siguen apagados.
 */
export function encabezadosPrivados({
  loaderHeaders,
  actionHeaders,
}: {
  loaderHeaders: Headers;
  actionHeaders: Headers;
}) {
  const unidos = new Headers({
    "Cache-Control": "private, no-store",
    "Permissions-Policy": PERMISOS_POR_DEFECTO.replace("geolocation=()", "geolocation=(self)"),
  });
  for (const origen of [loaderHeaders, actionHeaders]) {
    for (const cookie of origen.getSetCookie()) unidos.append("Set-Cookie", cookie);
  }
  return unidos;
}

/** Antes solo el domicilio permitía la ubicación; ahora todas las de empresa (ver arriba). */
export const encabezadosConUbicacion = encabezadosPrivados;
