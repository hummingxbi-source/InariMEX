import { leerEntorno } from "../entorno";
import { clienteDeAuth } from "../supabase/usuario";
import {
  cookieDeCierre,
  cookieDeSesion,
  leerSesion,
  NOMBRE_COOKIE,
  necesitaRenovar,
  type Sesion,
  sesionDesdeTokens,
  type TokensDeSupabase,
} from "./sesion";

export type ResultadoSesion = {
  sesion: Sesion | null;
  /** Si no es null, la ruta debe mandarlo en `Set-Cookie`. */
  setCookie: string | null;
};

type Renovar = (tokenRenovacion: string, env: object) => Promise<TokensDeSupabase | null>;

async function renovarConSupabase(tokenRenovacion: string, env: object) {
  const { data, error } = await clienteDeAuth(env).auth.refreshSession({
    refresh_token: tokenRenovacion,
  });
  return error || !data.session ? null : data.session;
}

/**
 * Lee la sesión de la petición y la renueva si el token está por vencer (ARQUITECTURA 7, paso 4).
 * Si la cookie está dañada o la renovación falla, la sesión se cierra.
 */
export async function obtenerSesion(
  request: Request,
  env: object,
  renovar: Renovar = renovarConSupabase,
  ahora = Math.floor(Date.now() / 1000),
): Promise<ResultadoSesion> {
  const { SESION_SECRETO } = leerEntorno(env);
  const sesion = await leerSesion(request, SESION_SECRETO, ahora);

  if (!sesion) {
    const traiaCookie = request.headers.get("Cookie")?.includes(`${NOMBRE_COOKIE}=`) ?? false;
    return { sesion: null, setCookie: traiaCookie ? cookieDeCierre() : null };
  }

  if (!necesitaRenovar(sesion, ahora)) return { sesion, setCookie: null };

  const tokens = await renovar(sesion.tokenRenovacion, env);
  const renovada =
    tokens &&
    sesionDesdeTokens(tokens, { recordar: sesion.recordar, creadaEn: sesion.creadaEn }, ahora);
  if (!renovada || renovada.usuarioId !== sesion.usuarioId) {
    return { sesion: null, setCookie: cookieDeCierre() };
  }
  return { sesion: renovada, setCookie: await cookieDeSesion(renovada, SESION_SECRETO, ahora) };
}
