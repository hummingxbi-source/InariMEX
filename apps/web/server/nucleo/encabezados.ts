/**
 * Encabezados de seguridad (ARQUITECTURA 9.4, RNF-35). Los pone workers/app.ts en toda respuesta
 * del Worker; los archivos estáticos llevan los suyos en public/_headers.
 *
 * Una ruta puede mandar su propio Permissions-Policy (la de grabar video, para la cámara) o su
 * propio Cache-Control (las páginas públicas): aquí no se pisan.
 */
type Ambiente = "local" | "staging" | "produccion";

/** Nonce nuevo por respuesta: 128 bits en base64. */
export function generarNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/**
 * CSP estricta con nonce. Solo corren los scripts con el nonce de esta respuesta y los que ellos
 * cargan ('strict-dynamic'): así el script de Turnstile y los módulos de cada ruta funcionan sin
 * abrir la puerta a scripts inyectados. 'unsafe-inline' y https: solo los usan navegadores viejos
 * que no entienden nonces; los actuales los ignoran.
 */
export function politicaDeContenido(nonce: string, ambiente: Ambiente): string {
  const local = ambiente === "local";
  const directivas: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [`'nonce-${nonce}'`, "'strict-dynamic'", "'unsafe-inline'", "https:"],
    "style-src": ["'self'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    // El navegador solo habla con el Worker (ADR-003). En local, Vite usa WebSocket para recargar.
    // La única excepción: el video de la postulación va directo a Cloudflare Stream (ADR-008).
    "connect-src": [
      "'self'",
      "https://upload.videodelivery.net",
      ...(local ? ["ws://localhost:*", "ws://127.0.0.1:*"] : []),
    ],
    // blob: es para que la persona vea su video antes de mandarlo.
    "media-src": ["'self'", "blob:"],
    "frame-src": ["https://challenges.cloudflare.com", "https://*.cloudflarestream.com"],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'none'"],
    "object-src": ["'none'"],
  };
  const texto = Object.entries(directivas).map(
    ([nombre, valores]) => `${nombre} ${valores.join(" ")}`,
  );
  if (!local) texto.push("upgrade-insecure-requests");
  return texto.join("; ");
}

/** Cámara, micrófono y demás funciones del dispositivo apagadas salvo que la ruta diga otra cosa. */
export const PERMISOS_POR_DEFECTO =
  "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), " +
  "hid=(), midi=(), display-capture=(), interest-cohort=()";

/** Devuelve la respuesta con los encabezados de seguridad. CSP solo en HTML, que es donde aplica. */
export function conEncabezadosDeSeguridad(
  respuesta: Response,
  { nonce, ambiente }: { nonce: string; ambiente: Ambiente },
): Response {
  // Las respuestas de fetch() o de redirect() pueden tener encabezados inmutables: se copian.
  const segura = new Response(respuesta.body, respuesta);
  const h = segura.headers;

  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("X-Frame-Options", "DENY");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  if (!h.has("Permissions-Policy")) h.set("Permissions-Policy", PERMISOS_POR_DEFECTO);
  // Nada se guarda en cachés salvo que la ruta lo pida (ARQUITECTURA 8: privadas con no-store).
  if (!h.has("Cache-Control")) h.set("Cache-Control", "private, no-store");
  if (ambiente !== "local") {
    // Dos años. Sin "preload" hasta que el dominio esté estable en producción.
    h.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  if (h.get("Content-Type")?.startsWith("text/html")) {
    h.set("Content-Security-Policy", politicaDeContenido(nonce, ambiente));
  }
  return segura;
}
