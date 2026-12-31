import { esquemaIdVacante, type FiltrosVacantes } from "@inarimex/esquemas";
import { data, redirect } from "react-router";
import {
  buscarVacantes,
  calcularCoincidencia,
  guardadasDe,
  listarVacantes,
  municipiosConVacantes,
  ordenarParaTi,
  pesosDeCoincidencia,
  reglasCandidato,
  servicioDeCv,
  servicioDeEmpresaDeVacante,
  servicioDeInvitaciones,
  servicioDePostulaciones,
  vacanteAbiertaPor,
  vacantePorId,
} from "../../../server/dominios/candidato";
import { reglasEmpresa, servicioDeVacantesPublicadas } from "../../../server/dominios/empresa";
import { destinoTrasEntrar } from "../../../server/dominios/plataforma";
import {
  autorizar,
  cookieDeCierre,
  errorDeFormulario,
  NoAutenticado,
  obtenerSesion,
  Prohibido,
  type Sesion,
  type Usuario,
} from "../../../server/nucleo";

type Acceso = { usuario: Usuario; sesion: Sesion; encabezados: Headers };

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

/**
 * El CV del candidato para un loader. Si la sesión ya no corresponde a una cuenta de candidato
 * (por ejemplo, la cuenta se borró al reiniciar la base local), cierra la sesión y manda a /entrar
 * en vez de fallar con un error 500.
 */
export async function cvDelCandidato(
  request: Request,
  env: object,
  acceso: { usuario: Usuario; sesion: Sesion; encabezados: Headers },
) {
  try {
    return await servicioDeCv(acceso.sesion, env).obtener(acceso.usuario.id);
  } catch (error) {
    if (error instanceof NoAutenticado) {
      const { pathname } = new URL(request.url);
      const encabezados = new Headers(acceso.encabezados);
      encabezados.delete("Set-Cookie");
      encabezados.append("Set-Cookie", cookieDeCierre());
      throw redirect(`/entrar?siguiente=${encodeURIComponent(pathname)}`, { headers: encabezados });
    }
    throw error;
  }
}

/**
 * Lo que hace falta para comparar: el CV (A), las vacantes publicadas (B) y los pesos que valen hoy
 * (C, D-108), leídos una sola vez por petición. La lectura de vacantes pasa por la regla de B y por
 * RLS con el token del candidato.
 */
async function leerParaComparar(request: Request, env: object, acceso: Acceso) {
  const cv = await cvDelCandidato(request, env, acceso);
  autorizar(acceso.sesion, reglasEmpresa.verVacantesPublicadas);
  const [publicadas, pesos] = await Promise.all([
    servicioDeVacantesPublicadas(acceso.sesion, env).listar(100),
    pesosDeCoincidencia(acceso.sesion, env),
  ]);
  return { cv, publicadas, pesos };
}

/**
 * RF-30 · Todas las vacantes de tu sector ordenadas por coincidencia con el CV, sin el mínimo de
 * D-131. `publicadas` cuenta también las de otros sectores.
 */
export async function vacantesParaTi(request: Request, env: object, acceso: Acceso) {
  const { cv, publicadas, pesos } = await leerParaComparar(request, env, acceso);
  return {
    cv,
    vacantes: ordenarParaTi(cv, publicadas, pesos),
    publicadas: publicadas.length,
  };
}

/**
 * RF-31 · Buscar y filtrar, sin mínimo. Los filtros ya vienen validados con
 * `esquemaFiltrosVacantes`.
 */
export async function buscarVacantesDelCandidato(
  request: Request,
  env: object,
  acceso: Acceso,
  filtros: FiltrosVacantes,
) {
  const { cv, publicadas, pesos } = await leerParaComparar(request, env, acceso);
  return { cv, vacantes: buscarVacantes(cv, publicadas, filtros, pesos) };
}

/**
 * RF-32 y RF-33 · Una vacante por su id, con su coincidencia (D-180). Es la que usan el detalle y la
 * postulación: no depende de que esté entre las 100 más nuevas. null si ya no se puede ver.
 */
export async function vacanteDelCandidato(
  request: Request,
  env: object,
  acceso: Acceso,
  id: string,
) {
  const cv = await cvDelCandidato(request, env, acceso);
  autorizar(acceso.sesion, reglasEmpresa.verVacantesPublicadas);
  if (!esquemaIdVacante.safeParse(id).success) return { cv, vacante: null };
  const [v, pesos] = await Promise.all([
    vacantePorId(acceso.sesion, env, id),
    pesosDeCoincidencia(acceso.sesion, env),
  ]);
  return { cv, vacante: v && { ...v, coincidencia: calcularCoincidencia(cv, v, pesos) } };
}

/**
 * La pestaña Vacantes: "para ti", "otras" o una búsqueda, según los filtros y el CV (D-131).
 * También da los municipios con vacantes para el filtro.
 */
export async function listaDelCandidato(
  request: Request,
  env: object,
  acceso: Acceso,
  filtros: FiltrosVacantes,
) {
  const { cv, publicadas, pesos } = await leerParaComparar(request, env, acceso);
  return {
    cv,
    lista: listarVacantes(cv, publicadas, filtros, pesos),
    municipios: municipiosConVacantes(publicadas),
  };
}

/**
 * RF-33 y RF-36 · El servicio de postulaciones, después de `autorizar`. Las funciones de la base
 * (D-026, D-027) sacan al candidato de la sesión y repiten la regla.
 */
export function postulacionesDelCandidato(
  env: object,
  acceso: { usuario: Usuario; sesion: Sesion; encabezados: Headers },
) {
  autorizar(acceso.sesion, reglasCandidato.misPostulaciones);
  return servicioDePostulaciones(acceso.sesion, env);
}

/** RF-116 · Las invitaciones a postularse, con la misma regla que las postulaciones. */
export function invitacionesDelCandidato(env: object, acceso: Acceso) {
  autorizar(acceso.sesion, reglasCandidato.misPostulaciones);
  return servicioDeInvitaciones(acceso.sesion, env);
}

/** RF-37 · Las vacantes guardadas, después de `autorizar`. RLS repite la regla (D-030). */
export function guardadasDelCandidato(
  env: object,
  acceso: { usuario: Usuario; sesion: Sesion; encabezados: Headers },
) {
  autorizar(acceso.sesion, reglasCandidato.miCv);
  return guardadasDe(acceso.sesion, env);
}

/** La empresa de una vacante (D-135) y su perfil (D-137), con la misma regla que las vacantes. */
export function empresasDelCandidato(env: object, acceso: Acceso) {
  autorizar(acceso.sesion, reglasEmpresa.verVacantesPublicadas);
  return servicioDeEmpresaDeVacante(acceso.sesion, env);
}

/** Contar la vista de una vacante y saber si está en pausa (D-136). */
export function alAbrirVacante(env: object, acceso: Acceso) {
  autorizar(acceso.sesion, reglasEmpresa.verVacantesPublicadas);
  return vacanteAbiertaPor(acceso.sesion, env);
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
