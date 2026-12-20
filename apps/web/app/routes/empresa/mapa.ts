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
 * `planet` sin nada más, por eso la segunda parte es opcional.
 */
const PERMITIDO = /^(styles|planet|fonts|sprites|natural_earth)(\/[A-Za-z0-9_\-./,% ]+)?$/;

export async function loader({ request, params }: Route.LoaderArgs) {
  const ruta = params["*"] ?? "";
  const sitio = request.headers.get("Sec-Fetch-Site");
  if (sitio && sitio !== "same-origin") return new Response(null, { status: 403 });
  if (!PERMITIDO.test(ruta) || ruta.includes("..")) return new Response(null, { status: 404 });

  const destino = `${ORIGEN}/${ruta}${new URL(request.url).search}`;
  const cache =
    typeof caches === "undefined" ? null : (caches as unknown as { default: Cache }).default;
  const clave = new Request(destino);
  const guardada = cache ? await cache.match(clave) : undefined;
  if (guardada) return conEncabezados(guardada);

  const respuesta = await fetch(destino, {
    headers: { Accept: request.headers.get("Accept") ?? "*/*" },
  });
  if (!respuesta.ok) return new Response(null, { status: respuesta.status === 404 ? 404 : 502 });

  const tipo = respuesta.headers.get("Content-Type") ?? "";
  let cuerpo: BodyInit | null = respuesta.body;
  if (tipo.includes("json")) {
    // El estilo y el TileJSON traen ligas absolutas a OpenFreeMap: que apunten aquí.
    const propio = `${new URL(request.url).origin}${PREFIJO}`;
    cuerpo = (await respuesta.text()).replaceAll(ORIGEN, propio);
  }
  // Mosaicos y fuentes casi no cambian; el estilo y el TileJSON, cada semana.
  const segundos = tipo.includes("json") ? 86_400 : 604_800;
  const lista = new Response(cuerpo, {
    status: 200,
    headers: {
      "Content-Type": tipo || "application/octet-stream",
      "Cache-Control": `public, max-age=${segundos}`,
    },
  });
  if (cache) await cache.put(clave, lista.clone());
  return conEncabezados(lista);
}

function conEncabezados(respuesta: Response) {
  const copia = new Response(respuesta.body, respuesta);
  copia.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  return copia;
}
