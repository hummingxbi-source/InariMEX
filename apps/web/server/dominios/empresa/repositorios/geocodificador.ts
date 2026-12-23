/**
 * Convierte un domicilio en un punto del mapa para centrarlo (D-074). Usa el servicio público de
 * Nominatim (OpenStreetMap) desde el Worker: el navegador nunca le habla directo (ADR-003).
 *
 * Reglas de uso de Nominatim que se cumplen aquí: una sola búsqueda cuando la persona termina de
 * escribir (nada de autocompletar), User-Agent que identifica a la app y resultados en caché. El
 * límite es de 1 búsqueda por segundo para toda la app: con el volumen de registros alcanza; si un
 * día no, se cambia el proveedor aquí sin tocar pantallas.
 *
 * Si no encuentra nada o el servicio falla, regresa null y la persona mueve el mapa a mano.
 */
export type Punto = { latitud: number; longitud: number };
export type Geocodificador = (d: {
  domicilio: string;
  municipio: string;
  cp: string;
}) => Promise<Punto | null>;

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const AGENTE = "InariMex/1.0 (+https://inarimex.com)";
/** Los mismos límites que la base (sucursales.latitud y longitud). */
const dentro = (p: Punto) =>
  p.latitud >= 18 && p.latitud <= 21 && p.longitud >= -101 && p.longitud <= -98;

type Respuesta = { lat?: string; lon?: string }[];

async function buscar(parametros: Record<string, string>): Promise<Punto | null> {
  const url = `${NOMINATIM}?${new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    countrycodes: "mx",
    "accept-language": "es",
    ...parametros,
  })}`;
  // En el Worker, la caché del borde guarda la respuesta un día; en pruebas no existe.
  const cache =
    typeof caches === "undefined" ? null : (caches as unknown as { default: Cache }).default;
  const clave = new Request(url);
  let respuesta = cache ? await cache.match(clave) : undefined;
  if (!respuesta) {
    const nueva = await fetch(url, {
      headers: { "User-Agent": AGENTE, Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!nueva.ok) return null;
    respuesta = new Response(nueva.body, nueva);
    respuesta.headers.set("Cache-Control", "public, max-age=86400");
    if (cache) await cache.put(clave, respuesta.clone());
  }
  const lista = (await respuesta.json()) as Respuesta;
  const primero = lista[0];
  if (!primero?.lat || !primero.lon) return null;
  const punto = { latitud: Number(primero.lat), longitud: Number(primero.lon) };
  return Number.isFinite(punto.latitud) && dentro(punto) ? punto : null;
}

export const geocodificarConNominatim: Geocodificador = async ({ domicilio, municipio, cp }) => {
  try {
    // Primero la calle completa; si no la encuentra, al menos el código postal.
    return (
      (await buscar({ q: `${domicilio}, ${cp} ${municipio}, México` })) ??
      (await buscar({ postalcode: cp, country: "México" }))
    );
  } catch {
    // Sin el domicilio en el registro (RNF-38).
    console.warn("geocodificador_fallo");
    return null;
  }
};
