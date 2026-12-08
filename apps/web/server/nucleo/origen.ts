import { Prohibido } from "./errores";

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Protección CSRF (ARQUITECTURA 9.4): toda petición que no sea GET debe venir de nuestro propio
 * origen. Se suma a SameSite=Lax de la cookie. Los webhooks (pagos, correo) no pasan por aquí:
 * se protegen verificando su firma.
 */
export function verificarOrigen(request: Request): void {
  if (METODOS_SEGUROS.has(request.method)) return;

  const propio = new URL(request.url).origin;
  const origen = request.headers.get("Origin");
  if (origen !== null) {
    if (origen === propio) return;
    throw new Prohibido();
  }

  // Sin Origin (navegadores viejos): se acepta solo si el navegador dice que es del mismo sitio.
  if (request.headers.get("Sec-Fetch-Site") === "same-origin") return;
  throw new Prohibido();
}
