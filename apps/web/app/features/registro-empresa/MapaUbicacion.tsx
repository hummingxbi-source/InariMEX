import { Icono, type PropsIcono, unir } from "@inarimex/ui";
import type { Map as MapaLibre } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

/**
 * Mapa para poner la sucursal en su lugar (D-074). Mismo patrón que las apps de viaje: el pin se
 * queda fijo al centro y se mueve el mapa; mientras se mueve, el pin se levanta y el texto dice qué
 * hacer; al soltar, queda el punto.
 *
 *   - Carga MapLibre solo en esta pantalla y solo en el navegador (pesa; el resto de la app no).
 *   - Los mosaicos pasan por el Worker (/empresa/mapa): la CSP no cambia.
 *   - Cuando la persona termina de escribir su domicilio, se busca una vez y el mapa vuela ahí.
 *   - Sin mapa (sin WebGL, sin red), el formulario sigue funcionando: el pin es opcional y la
 *     distancia sale del código postal.
 */
export type Busqueda = { domicilio: string; municipio: string; cp: string };
type Punto = { latitud: number; longitud: number };

const ESTILO = "/empresa/mapa/styles/positron";
/** Sin domicilio todavía: Ciudad de México o Toluca según el código postal. */
const CDMX: Punto = { latitud: 19.4326, longitud: -99.1332 };
const TOLUCA: Punto = { latitud: 19.2826, longitud: -99.6557 };
const centroDe = (cp: string | undefined) => (cp?.startsWith("5") ? TOLUCA : CDMX);

const IconoMiUbicacion = (p: PropsIcono) => (
  <Icono {...p}>
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
  </Icono>
);

/** El pin de la marca: navy con el centro claro y un punto naranja. */
function Pin({ moviendo }: { moviendo: boolean }) {
  return (
    <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
      <svg
        data-moviendo={moviendo}
        className="pin-mapa block"
        width="36"
        height="46"
        viewBox="0 0 36 46"
        aria-hidden="true"
      >
        <path
          d="M18 45c-1-1.4-15.5-16.5-15.5-27.5a15.5 15.5 0 0 1 31 0C33.5 28.5 19 43.6 18 45Z"
          className="fill-navy"
        />
        <circle cx="18" cy="17.5" r="7.5" className="fill-paper-2" />
        <circle cx="18" cy="17.5" r="3.5" className="fill-orange" />
      </svg>
      <span
        aria-hidden="true"
        className="pin-sombra mx-auto -mt-1 block h-1.5 w-3 rounded-full bg-navy/30"
      />
    </div>
  );
}

export function MapaUbicacion({
  inicial,
  busqueda,
}: {
  /** El pin que ya estaba guardado, o null. */
  inicial: Punto | null;
  /** Cambia cuando la persona termina de escribir el domicilio: el mapa lo busca una vez. */
  busqueda: Busqueda | null;
}) {
  const contenedor = useRef<HTMLElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  /** El punto solo cuenta si lo puso la persona o salió de su domicilio, no el centro por omisión. */
  const confiable = useRef(inicial !== null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "sin-mapa">("cargando");
  const [moviendo, setMoviendo] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(inicial);
  const [mensaje, setMensaje] = useState(
    inicial
      ? "Tu sucursal está aquí. Mueve el mapa si hace falta."
      : "Escribe tu domicilio y te lo busco en el mapa.",
  );

  // Carga el mapa una sola vez; la búsqueda tiene su propio efecto.
  // biome-ignore lint/correctness/useExhaustiveDependencies: el mapa se crea una vez, al montar.
  useEffect(() => {
    let cancelado = false;
    // En el servidor no existe el mapa: así MapLibre tampoco entra al paquete del Worker.
    if (import.meta.env.SSR) return;
    void (async () => {
      try {
        const [ml, { default: urlTrabajador }] = await Promise.all([
          import("maplibre-gl"),
          import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
        ]);
        if (cancelado || !contenedor.current) return;
        ml.setWorkerUrl(urlTrabajador);
        const centro = inicial ?? centroDe(busqueda?.cp);
        const m = new ml.Map({
          container: contenedor.current,
          style: `${window.location.origin}${ESTILO}`,
          center: [centro.longitud, centro.latitud],
          zoom: inicial ? 17 : 10,
          minZoom: 8,
          maxBounds: [
            [-101, 18],
            [-98, 21],
          ],
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          // En celular, un dedo desplaza la página y dos mueven el mapa: no atrapa el scroll.
          cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
        });
        m.touchZoomRotate.disableRotation();
        m.keyboard.disableRotation();
        m.on("load", () => {
          // Los colores de la marca sobre el mapa claro de OpenFreeMap.
          for (const capa of m.getStyle().layers ?? []) {
            try {
              if (capa.type === "background")
                m.setPaintProperty(capa.id, "background-color", "#F6F1E8");
              if (capa.type === "fill" && capa.id.includes("water"))
                m.setPaintProperty(capa.id, "fill-color", "#CFDDF0");
            } catch {
              // Una capa que no acepta el cambio se queda como viene.
            }
          }
          setEstado("listo");
        });
        // Si el estilo, los íconos o las fuentes no llegan (sin internet, OpenFreeMap caído), el
        // mapa nunca termina de cargar: se avisa en vez de dejar el recuadro vacío.
        let cargado = false;
        const sinMapa = (motivo: unknown) => {
          if (cargado || cancelado) return;
          console.warn("mapa_sin_cargar", motivo);
          setEstado("sin-mapa");
        };
        const reloj = window.setTimeout(() => sinMapa("tardo_demasiado"), 15_000);
        m.once("load", () => {
          cargado = true;
          window.clearTimeout(reloj);
        });
        m.on("error", (e) => {
          // Un mosaico suelto que falla no tapa el mapa; sin estilo, sí.
          if (!m.isStyleLoaded()) sinMapa(e.error?.message ?? e);
          else console.warn("mapa_recurso_fallo", e.error?.message ?? e);
        });
        m.on("movestart", (e) => {
          if (!("originalEvent" in e) || !e.originalEvent) return;
          confiable.current = true;
          setMoviendo(true);
          setMensaje("Suelta el mapa cuando el pin quede en la entrada de tu sucursal.");
        });
        m.on("moveend", () => {
          setMoviendo(false);
          if (!confiable.current) return;
          const c = m.getCenter();
          setPunto({ latitud: c.lat, longitud: c.lng });
          setMensaje("Tu sucursal quedó aquí. Mueve el mapa si hace falta.");
        });
        mapa.current = m;
      } catch {
        if (!cancelado) setEstado("sin-mapa");
      }
    })();
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Busca el domicilio cuando la persona termina de escribirlo.
  const clave = busqueda ? `${busqueda.domicilio}|${busqueda.municipio}|${busqueda.cp}` : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: la clave resume la búsqueda; solo se repite si cambió el domicilio.
  useEffect(() => {
    if (!busqueda) return;
    const controlador = new AbortController();
    setMensaje("Buscando tu calle…");
    const datos = new FormData();
    datos.set("domicilio", busqueda.domicilio);
    datos.set("municipio", busqueda.municipio);
    datos.set("cp", busqueda.cp);
    fetch("/empresa/ubicacion", { method: "POST", body: datos, signal: controlador.signal })
      .then((r) => r.json() as Promise<{ punto: Punto | null }>)
      .then(({ punto: encontrado }) => {
        const m = mapa.current;
        const destino = encontrado ?? centroDe(busqueda.cp);
        confiable.current = Boolean(encontrado);
        if (m) {
          const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const camara = {
            center: [destino.longitud, destino.latitud] as [number, number],
            zoom: encontrado ? 17 : 12,
          };
          if (quieto) m.jumpTo(camara);
          else m.flyTo({ ...camara, duration: 900 });
        } else if (encontrado) {
          setPunto(encontrado);
        }
        setMensaje(
          encontrado
            ? "Encontré tu calle. Mueve el mapa para que el pin quede en la entrada."
            : "No encontré la calle exacta. Mueve el mapa hasta tu sucursal.",
        );
      })
      .catch(() => {
        if (!controlador.signal.aborted)
          setMensaje("No pude buscarla. Mueve el mapa hasta tu sucursal.");
      });
    return () => controlador.abort();
  }, [clave]);

  // Permissions-Policy se fija al cargar el documento. Si la persona llegó aquí desde una página
  // que no permite la ubicación (como /registro), el navegador la niega sin preguntar. Chrome y
  // Edge dicen si está permitida: si no, se recarga una vez esta página, que sí la permite (D-079).
  useEffect(() => {
    const politica = (
      document as Document & {
        featurePolicy?: { allowsFeature?: (f: string) => boolean };
      }
    ).featurePolicy;
    if (!politica?.allowsFeature || politica.allowsFeature("geolocation")) return;
    try {
      if (sessionStorage.getItem("mapa-recargado") === location.pathname) return;
      sessionStorage.setItem("mapa-recargado", location.pathname);
    } catch {
      return;
    }
    location.reload();
  }, []);

  function miUbicacion() {
    if (!("geolocation" in navigator)) return;
    setMensaje("Buscando dónde estás…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lng } = p.coords;
        // El mapa no sale de la zona: si la persona está lejos, se lo decimos en vez de dejar el
        // pin pegado a la orilla.
        if (lat < 18 || lat > 21 || lng < -101 || lng > -98) {
          setMensaje(
            "Parece que no estás en la Ciudad de México ni en el Estado de México. Por ahora solo contratamos ahí: mueve el mapa hasta tu sucursal.",
          );
          return;
        }
        confiable.current = true;
        mapa.current?.jumpTo({ center: [lng, lat], zoom: 17 });
      },
      (error) =>
        setMensaje(
          error.code === error.PERMISSION_DENIED
            ? "Tu navegador no me dio permiso de ver tu ubicación. Puedes darlo en el candado junto a la dirección, o mover el mapa hasta tu sucursal."
            : error.code === error.TIMEOUT
              ? "Tardé mucho en encontrarte. Intenta otra vez o mueve el mapa hasta tu sucursal."
              : "Tu dispositivo no me dijo dónde estás (revisa que tenga la ubicación activada). Mueve el mapa hasta tu sucursal.",
        ),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const campos = (
    <>
      <input type="hidden" name="latitud" value={punto ? punto.latitud.toFixed(6) : ""} />
      <input type="hidden" name="longitud" value={punto ? punto.longitud.toFixed(6) : ""} />
    </>
  );

  if (estado === "sin-mapa") {
    return (
      <div className="flex flex-col gap-1 rounded-tarjeta border border-mist bg-paper-2 p-4">
        <p className="font-medium text-navy">No pude cargar el mapa</p>
        <p className="text-sm text-pretty text-ink-soft">
          No pasa nada: con tu domicilio y código postal es suficiente para calcular la distancia.
          Puedes seguir.
        </p>
        {campos}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-72 overflow-hidden rounded-tarjeta border border-mist bg-sky-100 sm:h-80 xl:h-[28rem]">
        <section
          ref={contenedor}
          aria-label="Mapa de tu sucursal. Usa las flechas del teclado para moverlo."
          // h-full y no absolute: la hoja de MapLibre le pone position: relative al contenedor y,
          // sin capa, le gana a Tailwind; con absolute el mapa se quedaba en 0 px de alto.
          className="h-full w-full"
        />
        {estado === "cargando" && (
          <div className="absolute inset-0 animate-pulse bg-sky-100" aria-hidden="true" />
        )}
        <Pin moviendo={moviendo} />
        <button
          type="button"
          onClick={miUbicacion}
          aria-label="Usar mi ubicación"
          title="Usar mi ubicación"
          className="absolute right-3 bottom-8 flex size-11 items-center justify-center rounded-full border border-mist bg-paper-2 text-navy hover:border-navy"
        >
          <IconoMiUbicacion tamano={20} />
        </button>
      </div>
      <p
        className={unir("text-sm", moviendo ? "text-ink-muted" : "text-ink-soft")}
        aria-live="polite"
      >
        {mensaje}
      </p>
      {campos}
    </div>
  );
}
