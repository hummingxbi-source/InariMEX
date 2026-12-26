/**
 * RF-35 · Lo que la postulación necesita del servicio de video. El servicio es de C (Cloudflare Stream,
 * ADR-008) y todavía no existe: aquí está el contrato que le pide A (D-140). Mientras, en local contesta
 * un simulador (`repositorios/video-simulado.ts`) y fuera de local no hay video.
 */
export type DuenoDeVideo = { candidatoId: string; vacanteId: string };

export type ServicioDeVideo = {
  /**
   * Una dirección de un solo uso para que el navegador suba el video directo, como formulario con el
   * campo `file`. Queda ligada a esta persona y a esta vacante, con su duración máxima.
   */
  crearSubida(dueno: DuenoDeVideo): Promise<{ uid: string; url: string }>;
  /** El video ya llegó, y es de esta persona para esta vacante. */
  confirmar(uid: string, dueno: DuenoDeVideo): Promise<boolean>;
};
