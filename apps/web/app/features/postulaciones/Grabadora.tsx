import { SEGUNDOS_DE_VIDEO } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { CORTE_MS, formatoDeGrabacion, minutosYSegundos, problemaDelArchivo } from "./video";

// RF-35 · Grabar el video de una postulación: cámara frontal, cuenta regresiva de 60 segundos, verlo y
// repetirlo antes de enviar. Se carga aparte, solo cuando la vacante pide video (RNF-11).

type Paso =
  | { en: "inicio" }
  | { en: "abriendo" }
  | { en: "camara" }
  | { en: "grabando"; restante: number }
  | { en: "listo"; url: string; segundos: number | null };

const SIN_CAMARA: Record<string, string> = {
  NotAllowedError:
    "No tengo permiso para usar tu cámara y tu micrófono. Actívalo en los ajustes de tu navegador o sube un video de tu galería.",
  NotFoundError: "No encontré una cámara en este aparato. Sube un video de tu galería.",
  NotReadableError:
    "Otra app está usando tu cámara. Ciérrala e intenta de nuevo, o sube un video de tu galería.",
};
const NO_SE_PUDO = "No pude abrir tu cámara. Intenta de nuevo o sube un video de tu galería.";

const marco = "aspect-[3/4] max-h-[60dvh] w-full rounded-tarjeta bg-navy-900 object-cover";

/** Cuánto dura un archivo, o null si el navegador no deja abrirlo. */
function duracionDe(url: string): Promise<number | null> {
  return new Promise((listo) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => listo(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => listo(null);
    v.src = url;
  });
}

/**
 * Permissions-Policy se fija al cargar el documento. Si se llegó aquí sin recargar, desde una página que
 * no permite la cámara, Chrome la niega sin preguntar: se recarga una vez (igual que el mapa, D-101).
 */
function useCamaraPermitida() {
  useEffect(() => {
    const politica = (
      document as Document & { featurePolicy?: { allowsFeature?: (f: string) => boolean } }
    ).featurePolicy;
    if (!politica?.allowsFeature || politica.allowsFeature("camera")) return;
    try {
      if (sessionStorage.getItem("video-recargado") === location.pathname) return;
      sessionStorage.setItem("video-recargado", location.pathname);
    } catch {
      return;
    }
    location.reload();
  }, []);
}

export default function Grabadora({
  alCambiar,
  bloqueada,
}: {
  /** El video listo para enviarse, o null mientras no haya uno. */
  alCambiar: (video: Blob | null) => void;
  /** Mientras se envía, ya no se cambia. */
  bloqueada: boolean;
}) {
  const [paso, setPaso] = useState<Paso>({ en: "inicio" });
  const [error, setError] = useState<string | null>(null);
  const [conGaleria, setConGaleria] = useState(false);
  const [sinVista, setSinVista] = useState(false);
  const vista = useRef<HTMLVideoElement>(null);
  const camara = useRef<MediaStream | null>(null);
  const grabador = useRef<MediaRecorder | null>(null);
  const url = useRef<string | null>(null);
  const montada = useRef(true);
  useCamaraPermitida();

  const apagar = useCallback(() => {
    for (const pista of camara.current?.getTracks() ?? []) pista.stop();
    camara.current = null;
  }, []);

  const soltarUrl = useCallback(() => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
  }, []);

  useEffect(() => {
    montada.current = true;
    if (!formatoDeGrabacion()) setConGaleria(true);
    return () => {
      // Al salir de la pantalla, la cámara se apaga aunque se estuviera grabando.
      montada.current = false;
      if (grabador.current?.state === "recording") grabador.current.stop();
      apagar();
      soltarUrl();
    };
  }, [apagar, soltarUrl]);

  // La cámara en vivo se conecta cuando ya existe el elemento.
  const enVivo = paso.en === "camara" || paso.en === "grabando";
  useEffect(() => {
    if (enVivo && vista.current) vista.current.srcObject = camara.current;
  }, [enVivo]);

  function terminar(video: Blob, segundos: number | null) {
    soltarUrl();
    url.current = URL.createObjectURL(video);
    setSinVista(false);
    setPaso({ en: "listo", url: url.current, segundos });
    alCambiar(video);
  }

  async function abrirCamara() {
    setError(null);
    soltarUrl();
    alCambiar(null);
    setPaso({ en: "abriendo" });
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 } },
        audio: true,
      });
      camara.current = flujo;
      if (!montada.current) return apagar();
      setPaso({ en: "camara" });
    } catch (e) {
      if (!montada.current) return;
      setError(SIN_CAMARA[(e as DOMException).name] ?? NO_SE_PUDO);
      setConGaleria(true);
      setPaso({ en: "inicio" });
    }
  }

  function grabar() {
    const mimeType = formatoDeGrabacion();
    if (!camara.current || !mimeType) return;
    const r = new MediaRecorder(camara.current, { mimeType, videoBitsPerSecond: 1_500_000 });
    const partes: Blob[] = [];
    let inicio = performance.now();
    let reloj = 0;
    let corte = 0;
    const parar = () => {
      if (r.state === "recording") r.stop();
    };
    // Si cambia de app o entra una llamada, el celular corta la cámara: se queda lo grabado.
    const alOcultarse = () => {
      if (document.hidden) parar();
    };
    r.onstart = () => {
      inicio = performance.now();
      reloj = window.setInterval(() => {
        const van = (performance.now() - inicio) / 1000;
        setPaso({ en: "grabando", restante: SEGUNDOS_DE_VIDEO - van });
      }, 250);
      corte = window.setTimeout(parar, CORTE_MS);
    };
    r.ondataavailable = (e) => {
      if (e.data.size > 0) partes.push(e.data);
    };
    r.onstop = () => {
      window.clearInterval(reloj);
      window.clearTimeout(corte);
      document.removeEventListener("visibilitychange", alOcultarse);
      apagar();
      if (!montada.current) return;
      if (partes.length === 0) {
        setError("No se grabó nada. Intenta de nuevo.");
        setPaso({ en: "inicio" });
        return;
      }
      terminar(new Blob(partes, { type: r.mimeType }), (performance.now() - inicio) / 1000);
    };
    document.addEventListener("visibilitychange", alOcultarse);
    grabador.current = r;
    r.start();
    setPaso({ en: "grabando", restante: SEGUNDOS_DE_VIDEO });
  }

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    const temporal = URL.createObjectURL(archivo);
    const segundos = await duracionDe(temporal);
    URL.revokeObjectURL(temporal);
    if (!montada.current) return;
    const problema = problemaDelArchivo(archivo, segundos);
    if (problema) return setError(problema);
    terminar(archivo, segundos);
  }

  const galeria = conGaleria && !enVivo && (
    <label className="inline-flex min-h-11 cursor-pointer items-center self-center font-semibold text-sky-600 hover:underline has-focus-visible:outline-3 has-focus-visible:outline-sky-500">
      <input
        type="file"
        accept="video/*"
        className="sr-only"
        disabled={bloqueada}
        onChange={(e) => {
          void elegir(e.currentTarget.files?.[0]);
          // Para poder elegir el mismo archivo otra vez.
          e.currentTarget.value = "";
        }}
      />
      {paso.en === "listo" ? "Elegir otro de mi galería" : "Subir un video de mi galería"}
    </label>
  );

  return (
    <div className="flex flex-col gap-3">
      {enVivo && (
        <div className="relative">
          {/* Como espejo, igual que la cámara de selfies. El video se graba al derecho. */}
          <video ref={vista} autoPlay muted playsInline className={`${marco} -scale-x-100`} />
          {paso.en === "grabando" && (
            <p
              role="timer"
              className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-navy-900 px-3 py-1 font-semibold text-paper tabular-nums"
            >
              <span aria-hidden="true" className="size-2.5 rounded-full bg-orange" />
              {minutosYSegundos(paso.restante)}
            </p>
          )}
        </div>
      )}

      {paso.en === "listo" &&
        (sinVista ? (
          <Aviso tono="info" titulo="Tu video quedó listo">
            Este navegador no me deja enseñártelo aquí
            {paso.segundos !== null && `, pero dura ${minutosYSegundos(paso.segundos)}`}. Puedes
            enviarlo o repetirlo.
          </Aviso>
        ) : (
          // biome-ignore lint/a11y/useMediaCaption: es su propia grabación, recién hecha
          <video
            src={paso.url}
            controls
            playsInline
            preload="metadata"
            aria-label="Tu video"
            onError={() => setSinVista(true)}
            className={marco}
          />
        ))}

      {error && <Aviso tono="error">{error}</Aviso>}

      {(paso.en === "inicio" || paso.en === "abriendo") && formatoDeGrabacion() !== null && (
        <Boton
          type="button"
          variante="secundario"
          anchoCompleto
          cargando={paso.en === "abriendo"}
          onClick={() => void abrirCamara()}
        >
          Abrir mi cámara
        </Boton>
      )}
      {paso.en === "camara" && (
        <Boton type="button" variante="secundario" anchoCompleto onClick={grabar}>
          Empezar a grabar
        </Boton>
      )}
      {paso.en === "grabando" && (
        <Boton
          type="button"
          variante="secundario"
          anchoCompleto
          onClick={() => grabador.current?.stop()}
        >
          Terminar
        </Boton>
      )}
      {paso.en === "listo" && formatoDeGrabacion() !== null && (
        <Boton
          type="button"
          variante="contorno"
          anchoCompleto
          disabled={bloqueada}
          onClick={() => void abrirCamara()}
        >
          Repetir
        </Boton>
      )}
      {galeria}
    </div>
  );
}
