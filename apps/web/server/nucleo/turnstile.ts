/**
 * Verifica en el servidor el token de Cloudflare Turnstile (ARQUITECTURA 9.1). Se usa en registro,
 * inicio de sesión y recuperar contraseña. Si Cloudflare no responde, se niega (falla cerrado).
 */
const URL_VERIFICACION = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verificarTurnstile(
  token: string,
  secreto: string,
  ip: string | null,
  pedir: typeof fetch = fetch,
): Promise<boolean> {
  if (!token) return false;
  const cuerpo = new FormData();
  cuerpo.append("secret", secreto);
  cuerpo.append("response", token);
  if (ip) cuerpo.append("remoteip", ip);
  try {
    const respuesta = await pedir(URL_VERIFICACION, { method: "POST", body: cuerpo });
    if (!respuesta.ok) return false;
    const datos = (await respuesta.json()) as { success?: unknown };
    return datos.success === true;
  } catch {
    return false;
  }
}
