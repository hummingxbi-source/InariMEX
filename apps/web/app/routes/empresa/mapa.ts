import type { Route } from "./+types/mapa";

// D-074 · El mapa del domicilio pasa por el Worker: el navegador solo habla con nuestro dominio
// (ADR-003) y la CSP no cambia. Los mosaicos, el estilo, las fuentes y los íconos vienen de
// OpenFreeMap (gratis, sin llave ni cookies; datos de OpenStreetMap) y se guardan en la caché del
// borde. Las ligas de OpenFreeMap que vienen dentro del estilo se reescriben para que también pasen
// por aquí.
//
// Solo responde a la propia app (Sec-Fetch-Site same-origin): no es un proxy de mapas abierto.

const ORIGEN = "https://tiles.openfreemap.org";
const PREFIJO = "/empresa/mapa";
/**
 * Solo lo que pide MapLibre: estilos, TileJSON, mosaicos, fuentes e íconos. El TileJSON es
 * `planet` sin nada más, por eso la segunda parte es opcional; los íconos de pantallas nítidas
 * llevan `@2x` (sprites/…/ofm@2x.png).
 */
const PERMITIDO = /^(styles|planet|fonts|sprites|natural_earth)(\/[A-Za-z0-9_\-./,%@ ]+)?$/;

export async function loader({ request, params }: Route.LoaderArgs) {
  const ruta = params["*"] ?? "";
  const sitio = request.headers.get("Sec-Fetch-Site");
  if (sitio && sitio !== "same-origin") return new Response(null, { status: 403 });
  if (!PERMITIDO.test(ruta) || ruta.includes("..")) return new Response(null, { status: 404 });

  // La ruta puede llegar con o sin %20 (las fuentes se llaman "Noto Sans Regular"): se normaliza.
  const destino = `${ORIGEN}/${encodeURI(sinCodificar(ruta))}${new URL(request.url).search}`;
  const cache =
    typeof caches === "undefined" ? null : (caches as unknown as { default: Cache }).default;
  const clave = new Request(destino);

  // En la caché va lo que manda OpenFreeMap tal cual. Las ligas se reescriben al responder, con el
  // origen de quien pregunta: si se guardaran reescritas, quien abre con localhost recibiría las
  // de 127.0.0.1 (otro sitio) y el navegador las bloquearía.
  let original = cache ? await cache.match(clave) : undefined;
  if (!original) {
    let respuesta: Response;
    try {
      respuesta = await fetch(destino, {
        headers: { Accept: request.headers.get("Accept") ?? "*/*" },
      });
    } catch {
      // Sin internet o sin OpenFreeMap: el mapa dice que no pudo cargar y el formulario sigue.
      return new Response(null, { status: 502 });
    }
    if (!respuesta.ok) return new Response(null, { status: respuesta.status === 404 ? 404 : 502 });
    const tipo = respuesta.headers.get("Content-Type") ?? "application/octet-stream";
    // Mosaicos y fuentes casi no cambian; el estilo y el TileJSON apuntan a la versión de la
    // semana, así que se guardan poco: una versión vieja pide mosaicos que ya no existen.
    const segundos = tipo.includes("json") ? 3_600 : 604_800;
    // El cuerpo se lee completo antes de guardarlo: guardar un flujo copiado mientras el otro
    // espera puede trabar la respuesta en el entorno local, y el mapa se queda cargando.
    original = new Response(await respuesta.arrayBuffer(), {
      status: 200,
      headers: { "Content-Type": tipo, "Cache-Control": `public, max-age=${segundos}` },
    });
    if (cache) {
      try {
        await cache.put(clave, original.clone());
      } catch {
        // Sin caché también funciona; solo tarda un poco más.
      }
    }
  }

  const tipo = original.headers.get("Content-Type") ?? "";
  const cuerpo = tipo.includes("json")
    ? (await original.text()).replaceAll(ORIGEN, `${new URL(request.url).origin}${PREFIJO}`)
    : original.body;
  const lista = new Response(cuerpo, original);
  lista.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  return lista;
}

function sinCodificar(ruta: string) {
  try {
    return decodeURI(ruta);
  } catch {
    return ruta;
  }
}
