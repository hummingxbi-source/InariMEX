import { aBase64Url } from "../base64url";
import { huella } from "../limites";
import { leerCookie } from "./sesion";

/** Un valor al azar que solo sirve para reconocer este navegador al volver a entrar (D-123). */
export const COOKIE_DISPOSITIVO = "__Host-dispositivo";
/** Lo más que aceptan los navegadores. */
const VIDA_SEGUNDOS = 400 * 24 * 60 * 60;

/** La huella para la base y el Set-Cookie que renueva o crea la cookie. */
export async function dispositivoDe(
  request: Request,
): Promise<{ huella: string; setCookie: string }> {
  const traida = leerCookie(request.headers.get("Cookie"), COOKIE_DISPOSITIVO);
  const valor =
    traida && /^[\w-]{43}$/.test(traida)
      ? traida
      : aBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  return {
    huella: await huella(valor),
    setCookie: `${COOKIE_DISPOSITIVO}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${VIDA_SEGUNDOS}`,
  };
}

// El orden importa: casi todos dicen también "Chrome" y "Safari".
const NAVEGADORES: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const EQUIPOS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "Chromebook"],
  [/Macintosh/, "Mac"],
  [/Linux/, "Linux"],
];

/** "Chrome en Android". Un iPad puede decir que es Mac. */
export function nombreDeDispositivo(agente: string | null): string {
  const buscar = (lista: [RegExp, string][]) => lista.find(([r]) => r.test(agente ?? ""))?.[1];
  const equipo = buscar(EQUIPOS);
  const navegador = buscar(NAVEGADORES) ?? "Un navegador";
  return equipo ? `${navegador} en ${equipo}` : navegador;
}
