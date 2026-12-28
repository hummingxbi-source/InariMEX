import { leerEntorno } from "./entorno";
import { DemasiadasPeticiones } from "./errores";
import { crearLimite, type Limitador } from "./limites";
import { verificarOrigen } from "./origen";
import { leerSesion, NOMBRE_COOKIE } from "./sesion/sesion";

// Tope general por persona, antes de atender cualquier petición (RNF-34, D-170). Se suma a los
// límites de cada acción. Quien no tiene sesión sigue con los límites por conexión: aquí no se
// cuenta por conexión para no bloquear a varias personas en el mismo wifi (D-149).

type Limites = { LIMITE_LECTURAS?: Limitador; LIMITE_ENVIOS?: Limitador };

const PAGINA = `<!doctype html>
<html lang="es-MX">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#1C3561" />
    <title>Espera un minuto · InariMex</title>
    <link rel="icon" href="/iconos/icono.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/sin-conexion.css" />
  </head>
  <body>
    <main>
      <img src="/iconos/icono.svg" alt="" width="56" height="56" />
      <h1>Espera un minuto</h1>
      <p>Recibí demasiadas peticiones de tu cuenta. En un minuto puedes seguir.</p>
      <form method="get"><button class="boton" type="submit">Intentar de nuevo</button></form>
    </main>
  </body>
</html>`;

/** Lo que manda otro sitio se rechaza después y no toca la base: no gasta los envíos de la persona. */
function esEnvioPropio(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return false;
  try {
    verificarOrigen(request);
    return true;
  } catch {
    return false;
  }
}

/** La respuesta 429 si la persona se pasó; null si puede seguir. */
export async function frenarSiSePasa(
  request: Request,
  env: object & Limites,
): Promise<Response | null> {
  if (!request.headers.get("Cookie")?.includes(`${NOMBRE_COOKIE}=`)) return null;
  try {
    const sesion = await leerSesion(request, leerEntorno(env).SESION_SECRETO);
    if (!sesion) return null;
    const limitar = esEnvioPropio(request)
      ? crearLimite(env.LIMITE_ENVIOS, "envios")
      : crearLimite(env.LIMITE_LECTURAS, "lecturas");
    await limitar(sesion.usuarioId);
    return null;
  } catch (error) {
    // Si falla otra cosa, la app sigue: esto es una protección extra y no debe tumbarla.
    if (!(error instanceof DemasiadasPeticiones)) {
      console.error("limite_por_persona", error);
      return null;
    }
    // Al cambiar de pantalla la app pide datos: con un 429 enseña PantallaDeError.
    const esPagina = request.headers.get("Accept")?.includes("text/html") ?? false;
    return new Response(esPagina ? PAGINA : error.mensajeParaUsuario, {
      status: error.estado,
      headers: {
        "Content-Type": `${esPagina ? "text/html" : "text/plain"}; charset=utf-8`,
        "Retry-After": String(error.reintentarEnSegundos),
        "Cache-Control": "no-store",
      },
    });
  }
}
