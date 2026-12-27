export type Subida = { uid: string; url: string };
/** `falta`: todavía no llega. `no_sirve`: llegó, pero Stream no lo pudo usar. */
export type EstadoDeVideo = "falta" | "listo" | "no_sirve";
/** `marco`: página del reproductor, para un iframe. `archivo`: el video, para <video>. */
export type EnlaceDeVideo = { tipo: "marco" | "archivo"; url: string };

export type Videos = {
  /** Dirección de un solo uso a donde el navegador manda el archivo. */
  crearSubida(candidatoId: string): Promise<Subida>;
  estado(uid: string): Promise<EstadoDeVideo>;
  /** Para verlo, con permiso que caduca. Null si ya no existe. */
  enlace(uid: string): Promise<EnlaceDeVideo | null>;
  /** Que ya no exista también cuenta como borrado. */
  borrar(uid: string): Promise<void>;
};
