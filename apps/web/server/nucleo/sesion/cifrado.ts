import { aBase64Url, deBase64Url } from "../base64url";

/**
 * Cifrado autenticado (AES-256-GCM) para la cookie de sesión. Si alguien cambia un solo byte,
 * `descifrar` devuelve null. El `contexto` amarra el texto cifrado a su uso (no se puede mover
 * de una cookie a otra).
 */
const VERSION = "v1";
const codificador = new TextEncoder();
const decodificador = new TextDecoder();
const llaves = new Map<string, Promise<CryptoKey>>();

function llave(secretoBase64: string): Promise<CryptoKey> {
  let promesa = llaves.get(secretoBase64);
  if (!promesa) {
    const bytes = Uint8Array.from(atob(secretoBase64), (c) => c.charCodeAt(0));
    if (bytes.length !== 32) throw new Error("El secreto de sesión debe ser de 32 bytes");
    promesa = crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
    llaves.set(secretoBase64, promesa);
  }
  return promesa;
}

export async function cifrar(texto: string, secreto: string, contexto: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: codificador.encode(contexto) },
    await llave(secreto),
    codificador.encode(texto),
  );
  return `${VERSION}.${aBase64Url(iv)}.${aBase64Url(new Uint8Array(cifrado))}`;
}

export async function descifrar(
  token: string,
  secreto: string,
  contexto: string,
): Promise<string | null> {
  const [version, iv, cifrado, ...resto] = token.split(".");
  if (version !== VERSION || !iv || !cifrado || resto.length > 0) return null;
  try {
    const claro = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: deBase64Url(iv), additionalData: codificador.encode(contexto) },
      await llave(secreto),
      deBase64Url(cifrado),
    );
    return decodificador.decode(claro);
  } catch {
    return null;
  }
}
