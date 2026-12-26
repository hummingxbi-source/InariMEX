import type { DuenoDeVideo, ServicioDeVideo } from "../servicios/video";

/**
 * El servicio de video de mentiras, solo para local (D-140). Recuerda en memoria qué subidas creó y
 * cuáles llegaron; el video no se guarda en ningún lado. Se borra al reiniciar `pnpm dev`.
 */
const subidas = new Map<string, DuenoDeVideo & { llego: boolean }>();

export const videoSimulado: ServicioDeVideo = {
  async crearSubida(dueno) {
    const uid = crypto.randomUUID().replaceAll("-", "");
    subidas.set(uid, { ...dueno, llego: false });
    return { uid, url: `/candidato/video-simulado/${uid}` };
  },

  async confirmar(uid, { candidatoId, vacanteId }) {
    const s = subidas.get(uid);
    return s?.llego === true && s.candidatoId === candidatoId && s.vacanteId === vacanteId;
  },
};

/** Lo que haría Stream al recibir el archivo. false si la dirección no existe, no es suya o ya se usó. */
export function recibirVideoSimulado(uid: string, candidatoId: string): boolean {
  const s = subidas.get(uid);
  if (!s || s.llego || s.candidatoId !== candidatoId) return false;
  s.llego = true;
  return true;
}
