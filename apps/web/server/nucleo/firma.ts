/** Un aviso firmado hace más de 5 minutos se rechaza: alguien pudo copiarlo y repetirlo. */
const TOLERANCIA_SEGUNDOS = 5 * 60;

/**
 * Comprueba que un webhook viene de quien dice (ARQUITECTURA 9.5). Es la firma de Svix, la que usa
 * Resend: HMAC-SHA256 de `id.fecha.cuerpo`. `cuerpo` va tal como llegó, sin convertirlo a JSON.
 */
export async function firmaValida(
  encabezados: Headers,
  cuerpo: string,
  secreto: string,
  ahora = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const id = encabezados.get("svix-id");
  const fecha = encabezados.get("svix-timestamp");
  const firmas = encabezados.get("svix-signature");
  if (!id || !fecha || !firmas || !/^\d+$/.test(fecha)) return false;
  if (Math.abs(ahora - Number(fecha)) > TOLERANCIA_SEGUNDOS) return false;

  const llave = await crypto.subtle.importKey(
    "raw",
    bytes(secreto.replace(/^whsec_/, "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const firmado = new TextEncoder().encode(`${id}.${fecha}.${cuerpo}`);
  // Llegan varias mientras se cambia el secreto. `verify` compara en tiempo constante.
  for (const firma of firmas.split(" ")) {
    if (!firma.startsWith("v1,")) continue;
    try {
      if (await crypto.subtle.verify("HMAC", llave, bytes(firma.slice(3)), firmado)) return true;
    } catch {
      // No era base64: no es una firma.
    }
  }
  return false;
}

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
