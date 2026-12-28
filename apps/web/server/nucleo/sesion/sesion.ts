import { z } from "zod";
import { deBase64Url } from "../base64url";
import { cifrar, descifrar } from "./cifrado";

/**
 * Sesión del usuario en una cookie `__Host-sesion` cifrada, HttpOnly, Secure y SameSite=Lax
 * (ARQUITECTURA 7 y 9.1). El navegador nunca ve los tokens de Supabase.
 */
export const NOMBRE_COOKIE = "__Host-sesion";
/** Aunque se renueve, la sesión de un candidato o una empresa no vive más de 30 días; después hay que volver a entrar. */
export const VIDA_MAXIMA_SEGUNDOS = 30 * 24 * 60 * 60;
/** Se renueva el token de acceso cuando le queda menos de esto. */
export const MARGEN_RENOVACION_SEGUNDOS = 60;

/**
 * Un administrador ve los datos de todos: su sesión dura menos y se cierra si nadie la usa (D-171).
 * El token de acceso vive 1 hora y se renueva al usar la app. Si lleva este tiempo vencido, nadie la
 * usó desde antes: se cierra entre 30 y 90 minutos después de la última vez.
 */
export const VIDA_MAXIMA_ADMIN_SEGUNDOS = 12 * 60 * 60;
export const SIN_USAR_ADMIN_SEGUNDOS = 30 * 60;

export const ROLES = ["candidato", "empresa", "admin"] as const;
export type Rol = (typeof ROLES)[number];

const esquemaSesion = z.object({
  v: z.literal(1),
  usuarioId: z.uuid(),
  rol: z.enum(ROLES),
  aal: z.enum(["aal1", "aal2"]),
  tokenAcceso: z.string().min(1),
  tokenRenovacion: z.string().min(1),
  /** Cuándo vence el token de acceso (segundos desde 1970). */
  expiraEn: z.number().int(),
  /** Cuándo se inició sesión; marca la vida máxima. */
  creadaEn: z.number().int(),
  /** Si la persona pidió "Recordarme en este dispositivo". */
  recordar: z.boolean(),
});

export type Sesion = z.infer<typeof esquemaSesion>;

/** Lo que devuelve Supabase Auth al entrar o renovar. */
export type TokensDeSupabase = {
  access_token: string;
  refresh_token: string;
  expires_at?: number | undefined;
};

const esquemaJwt = z.object({
  sub: z.uuid(),
  exp: z.number(),
  aal: z.enum(["aal1", "aal2"]).default("aal1"),
  app_metadata: z
    .object({ rol: z.enum(ROLES).optional() })
    .loose()
    .optional(),
});

/**
 * Arma la sesión con los tokens que el Worker recibió directo de Supabase Auth.
 * El rol sale de app_metadata, que solo el servidor puede escribir. Sin rol válido no hay sesión.
 */
export function sesionDesdeTokens(
  tokens: TokensDeSupabase,
  opciones: { recordar: boolean; creadaEn?: number | undefined },
  ahora = segundosActuales(),
): Sesion | null {
  const [, carga] = tokens.access_token.split(".");
  if (!carga) return null;
  let datos: unknown;
  try {
    datos = JSON.parse(new TextDecoder().decode(deBase64Url(carga)));
  } catch {
    return null;
  }
  const jwt = esquemaJwt.safeParse(datos);
  const rol = jwt.success ? jwt.data.app_metadata?.rol : undefined;
  if (!jwt.success || !rol) return null;

  return {
    v: 1,
    usuarioId: jwt.data.sub,
    rol,
    aal: jwt.data.aal,
    tokenAcceso: tokens.access_token,
    tokenRenovacion: tokens.refresh_token,
    expiraEn: tokens.expires_at ?? jwt.data.exp,
    creadaEn: opciones.creadaEn ?? ahora,
    recordar: opciones.recordar,
  };
}

export async function leerSesion(
  request: Request,
  secreto: string,
  ahora = segundosActuales(),
): Promise<Sesion | null> {
  const valor = leerCookie(request.headers.get("Cookie"), NOMBRE_COOKIE);
  if (!valor) return null;

  const claro = await descifrar(valor, secreto, NOMBRE_COOKIE);
  if (!claro) return null;

  let datos: unknown;
  try {
    datos = JSON.parse(claro);
  } catch {
    return null;
  }
  const sesion = esquemaSesion.safeParse(datos);
  if (!sesion.success) return null;
  return yaTermino(sesion.data, ahora) ? null : sesion.data;
}

const vidaMaxima = (rol: Rol) =>
  rol === "admin" ? VIDA_MAXIMA_ADMIN_SEGUNDOS : VIDA_MAXIMA_SEGUNDOS;

function yaTermino({ rol, creadaEn, expiraEn }: Sesion, ahora: number): boolean {
  if (ahora - creadaEn > vidaMaxima(rol)) return true;
  return rol === "admin" && ahora - expiraEn > SIN_USAR_ADMIN_SEGUNDOS;
}

export function necesitaRenovar(sesion: Sesion, ahora = segundosActuales()): boolean {
  return sesion.expiraEn - ahora < MARGEN_RENOVACION_SEGUNDOS;
}

/** Encabezado Set-Cookie con la sesión cifrada. */
export async function cookieDeSesion(
  sesion: Sesion,
  secreto: string,
  ahora = segundosActuales(),
): Promise<string> {
  const valor = await cifrar(JSON.stringify(sesion), secreto, NOMBRE_COOKIE);
  const atributos = [`${NOMBRE_COOKIE}=${valor}`, "Path=/", "HttpOnly", "Secure", "SameSite=Lax"];
  if (sesion.recordar) {
    const restante = Math.max(0, vidaMaxima(sesion.rol) - (ahora - sesion.creadaEn));
    atributos.push(`Max-Age=${restante}`);
  }
  return atributos.join("; ");
}

/** Encabezado Set-Cookie que borra la sesión. */
export function cookieDeCierre(): string {
  return `${NOMBRE_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function leerCookie(encabezado: string | null, nombre: string): string | null {
  if (!encabezado) return null;
  for (const parte of encabezado.split(";")) {
    const [clave, ...valor] = parte.trim().split("=");
    if (clave === nombre) return valor.join("=") || null;
  }
  return null;
}

function segundosActuales(): number {
  return Math.floor(Date.now() / 1000);
}
