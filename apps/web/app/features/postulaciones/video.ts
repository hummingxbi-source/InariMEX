import { SEGUNDOS_DE_VIDEO, TAMANO_MAXIMO_VIDEO } from "@inarimex/esquemas";

// RF-35 · Lo que no depende de la pantalla al grabar y subir el video de una postulación.

/** Un poco antes de 60 s: al cerrar el archivo, el grabador suma unas décimas y ya no se aceptaría. */
export const CORTE_MS = SEGUNDOS_DE_VIDEO * 1000 - 500;

/** Safari graba MP4; Chrome y Firefox, WebM. null: este navegador no sabe grabar. */
export function formatoDeGrabacion(): string | null {
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
  const formatos = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  return formatos.find((f) => MediaRecorder.isTypeSupported(f)) ?? null;
}

/** "0:07". */
export function minutosYSegundos(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Por qué no sirve un video de la galería, o null. Sin duración, la revisa el servicio de video. */
export function problemaDelArchivo(
  archivo: { type: string; size: number },
  segundos: number | null,
): string | null {
  if (!archivo.type.startsWith("video/")) return "Ese archivo no es un video. Elige otro.";
  if (archivo.size > TAMANO_MAXIMO_VIDEO)
    return "Ese video pesa más de 200 MB. Elige uno más corto.";
  if (segundos !== null && segundos >= SEGUNDOS_DE_VIDEO + 1)
    return `Ese video dura ${minutosYSegundos(segundos)}. Elige uno de máximo ${SEGUNDOS_DE_VIDEO} segundos.`;
  return null;
}

/** El servidor contestó que no: repetirlo daría lo mismo. */
class Rechazado extends Error {}

function mandar(url: string, video: Blob, alAvanzar: (porcentaje: number) => void) {
  return new Promise<void>((listo, fallo) => {
    // XMLHttpRequest y no fetch: es el que dice cuánto lleva subido.
    const peticion = new XMLHttpRequest();
    peticion.open("POST", url);
    peticion.upload.onprogress = (e) => {
      if (e.lengthComputable) alAvanzar(Math.round((e.loaded / e.total) * 100));
    };
    peticion.onload = () => {
      if (peticion.status < 300) listo();
      else if (peticion.status < 500) fallo(new Rechazado());
      else fallo(new Error("servicio de video"));
    };
    peticion.onerror = () => fallo(new Error("red"));
    const datos = new FormData();
    // Sin el nombre original del archivo: no le sirve a nadie y puede decir algo personal.
    datos.append("file", video, "video");
    peticion.send(datos);
  });
}

const esperar = (ms: number) => new Promise((seguir) => setTimeout(seguir, ms));

/**
 * Sube el video y devuelve su identificador. Si se corta la red lo intenta 3 veces, cada una con su
 * propia dirección, porque son de un solo uso.
 */
export async function subirVideo(
  vacanteId: string,
  video: Blob,
  alAvanzar: (porcentaje: number) => void,
  { enviar = mandar, pausa = esperar } = {},
): Promise<string> {
  for (let intento = 1; ; intento++) {
    try {
      const r = await fetch(`/candidato/vacantes/${vacanteId}/video`, { method: "POST" });
      // Redirigida: se cerró la sesión.
      if (r.redirected || (r.status >= 400 && r.status < 500)) throw new Rechazado();
      if (!r.ok) throw new Error("subida");
      const { uid, url } = (await r.json()) as { uid: string; url: string };
      await enviar(url, video, alAvanzar);
      return uid;
    } catch (error) {
      if (error instanceof Rechazado || intento === 3) throw error;
      await pausa(1000 * intento);
    }
  }
}
