// RF-35 · Lo que no depende de la pantalla al grabar el video de una postulación. Subirlo es de C
// (`features/video/subirVideo.ts`, D-129).

/** RN-16 · Dura 60 segundos como máximo (Luis, 15 dic). */
export const SEGUNDOS_DE_VIDEO = 60;
/** El tope de Stream para subir de una sola vez. */
const TAMANO_MAXIMO = 200 * 1024 * 1024;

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
  if (archivo.size > TAMANO_MAXIMO) return "Ese video pesa más de 200 MB. Elige uno más corto.";
  if (segundos !== null && segundos >= SEGUNDOS_DE_VIDEO + 1)
    return `Ese video dura ${minutosYSegundos(segundos)}. Elige uno de máximo ${SEGUNDOS_DE_VIDEO} segundos.`;
  return null;
}

const MARCA = "video-recargado";

/**
 * Si hay que recargar para que se pueda usar la cámara. Una sola vez por visita: si tras recargar sigue
 * sin permitirse, no se insiste. Ya permitida, se borra la marca para que sirva la próxima vez.
 */
export function hayQueRecargar(permitida: boolean, ruta: string): boolean {
  try {
    if (permitida) {
      sessionStorage.removeItem(MARCA);
      return false;
    }
    if (sessionStorage.getItem(MARCA) === ruta) return false;
    sessionStorage.setItem(MARCA, ruta);
    return true;
  } catch {
    // Sin dónde anotarlo, recargar podría no terminar nunca.
    return false;
  }
}
