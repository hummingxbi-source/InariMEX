import { aBase64Url } from "../base64url";

// Solo para pruebas: valores ficticios, nunca llaves reales.
export const SECRETO = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
export const OTRO_SECRETO = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));
export const ID_ANA = "6f1c2a52-6a5e-4d4c-9b7e-1f2a3b4c5d6e";
export const ID_BETO = "0b9d8c7e-1a2b-4c3d-8e9f-a0b1c2d3e4f5";

export const entornoDePrueba = {
  AMBIENTE: "local",
  SUPABASE_URL: "http://127.0.0.1:55321",
  SUPABASE_LLAVE_PUBLICA: "llave-publica-de-prueba-123456",
  SUPABASE_LLAVE_SERVICIO: "llave-servicio-de-prueba-123456",
  SESION_SECRETO: SECRETO,
  TURNSTILE_LLAVE_SITIO: "1x00000000000000000000AA",
  TURNSTILE_SECRETO: "1x0000000000000000000000000000000AA",
};

/** JWT sin firma válida, con la forma del que entrega Supabase Auth. */
export function jwtFalso(datos: Record<string, unknown>): string {
  const parte = (objeto: object) => aBase64Url(new TextEncoder().encode(JSON.stringify(objeto)));
  return `${parte({ alg: "HS256", typ: "JWT" })}.${parte(datos)}.firma`;
}

export function tokensDe(opciones: { id?: string; rol?: string; aal?: string; exp: number }) {
  const app_metadata = opciones.rol ? { rol: opciones.rol } : {};
  return {
    access_token: jwtFalso({
      sub: opciones.id ?? ID_ANA,
      exp: opciones.exp,
      aal: opciones.aal ?? "aal1",
      app_metadata,
    }),
    refresh_token: "renovacion-de-prueba",
    expires_at: opciones.exp,
  };
}

export function peticionConCookie(setCookie: string): Request {
  const [par] = setCookie.split(";");
  return new Request("https://app.inarimex.test/", { headers: { Cookie: par ?? "" } });
}
