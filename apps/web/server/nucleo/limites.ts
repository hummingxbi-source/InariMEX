import { DemasiadasPeticiones } from "./errores";

/** Lo mínimo que necesitamos del binding de límites de Cloudflare. */
export type Limitador = { limit: (opciones: { key: string }) => Promise<{ success: boolean }> };

/**
 * Límite por clave dentro del Worker (ADR-016). Las claves no llevan datos personales: el correo
 * se pasa como huella (ver `huella`).
 */
export function crearLimite(limitador: Limitador | undefined, prefijo: string) {
  return async (clave: string): Promise<void> => {
    if (!limitador) {
      console.warn("limite_sin_binding", { prefijo });
      return;
    }
    const { success } = await limitador.limit({ key: `${prefijo}:${clave}` });
    if (!success) throw new DemasiadasPeticiones(60);
  };
}

/** SHA-256 en hexadecimal: sirve para usar un correo como clave sin guardarlo. */
export async function huella(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** IP de quien hace la petición, como la entrega Cloudflare. */
export function ipDe(request: Request): string | null {
  return request.headers.get("CF-Connecting-IP");
}
