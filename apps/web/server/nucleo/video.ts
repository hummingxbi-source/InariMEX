import { ErrorDeApp } from "./errores";
import { type AlmacenLocal, crearSimulador } from "./video-simulado";
import type { Videos } from "./video-tipos";

/**
 * Videos de postulación (ADR-008, D-129). Local: un simulador que guarda el archivo en tu
 * computadora. Staging y producción: Cloudflare Stream. Quien lo usa no nota la diferencia.
 */

/** RN-16 pide 60 segundos. Los dos de más son para el celular que corta un instante tarde. */
const MAXIMO_SEGUNDOS = 62;
const VIDA_SUBIDA_MS = 30 * 60 * 1000;
const VIDA_ENLACE_MS = 60 * 60 * 1000;

export class VideoNoDisponible extends ErrorDeApp {
  constructor() {
    super(503, "video_no_disponible", "Por ahora no podemos recibir videos. Intenta más tarde.");
  }
}

type EntornoDeVideo = {
  AMBIENTE?: string;
  URL_APP?: string;
  STREAM?: StreamBinding;
  VIDEOS_LOCALES?: AlmacenLocal;
};

/** `null` si este ambiente todavía no tiene Stream. */
export function crearVideos(env: object): Videos | null {
  const { AMBIENTE, URL_APP, STREAM, VIDEOS_LOCALES } = env as EntornoDeVideo;
  if (AMBIENTE === "local") return VIDEOS_LOCALES ? crearSimulador(VIDEOS_LOCALES) : null;
  // Sin la dirección de la app no hay a qué sitio limitarlo.
  const sitio = URL_APP && URL.canParse(URL_APP) ? new URL(URL_APP).host : null;
  return STREAM && sitio ? conStream(STREAM, sitio) : null;
}

function conStream(stream: StreamBinding, sitio: string): Videos {
  return {
    async crearSubida(candidatoId) {
      const { id, uploadURL } = await stream.createDirectUpload({
        maxDurationSeconds: MAXIMO_SEGUNDOS,
        expiry: new Date(Date.now() + VIDA_SUBIDA_MS).toISOString(),
        creator: candidatoId,
        requireSignedURLs: true,
        allowedOrigins: [sitio],
      });
      return { uid: id, url: uploadURL };
    },
    async estado(uid) {
      const video = await siExiste(stream.video(uid).details());
      if (!video || video.status.state === "pendingupload") return "falta";
      return video.status.state === "error" ? "no_sirve" : "listo";
    },
    async enlace(uid) {
      const video = await siExiste(stream.video(uid).details());
      if (!video) return null;
      const llave = await stream
        .video(uid)
        .generateToken({ expiresAt: new Date(Date.now() + VIDA_ENLACE_MS) });
      return {
        tipo: "marco",
        url: `https://customer-${video.customerCode}.cloudflarestream.com/${llave}/iframe`,
      };
    },
    async borrar(uid) {
      await siExiste(stream.video(uid).delete());
    },
  };
}

async function siExiste<T>(pedido: Promise<T>): Promise<T | null> {
  try {
    return await pedido;
  } catch (error) {
    const { name, statusCode } = error as { name?: string; statusCode?: number };
    if (name === "NotFoundError" || statusCode === 404) return null;
    throw error;
  }
}
