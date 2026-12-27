// RF-35 · Sube el video de una postulación directo a Cloudflare Stream, con reintentos. La pantalla
// que graba solo llama a `subirVideo`; después, `postularme` toma el último video por su cuenta.

/** El tope de Stream para subir de una sola vez. */
const MAXIMO_BYTES = 200 * 1024 * 1024;
const ESPERAS_MS = [1000, 4000];

const MENSAJES = {
  sin_permiso: "Completa tu CV antes de grabar tu video.",
  no_disponible: "Esta vacante ya no recibe postulaciones.",
  no_pide_video: "Esta vacante no pide video.",
  ya_postulado: "Ya te postulaste a esta vacante.",
  demasiados: "Ya grabaste muchos videos hoy. Vuelve a intentarlo mañana.",
  muy_pesado: "Tu video pesa demasiado. Graba uno aquí mismo o elige otro.",
  no_sirve: "No pudimos usar ese video. Revisa que dure máximo 60 segundos o graba otro.",
  sin_conexion: "No pudimos subir tu video. Revisa tu conexión y vuelve a intentar.",
  sesion: "Tu sesión terminó. Vuelve a entrar para continuar.",
} as const;

export type MotivoDeFalla = keyof typeof MENSAJES;
export type ResultadoDeSubir = { ok: true } | { ok: false; motivo: MotivoDeFalla; mensaje: string };

type Mandar = (
  url: string,
  cuerpo: FormData,
  alAvanzar: (porcentaje: number) => void,
) => Promise<number>;

export type OpcionesDeSubir = {
  vacanteId: string;
  video: Blob;
  /** De 0 a 100. */
  alAvanzar?: (porcentaje: number) => void;
  /** Para las pruebas. */
  pedir?: typeof fetch;
  mandar?: Mandar;
  esperar?: (ms: number) => Promise<unknown>;
};

export async function subirVideo({
  vacanteId,
  video,
  alAvanzar = () => {},
  pedir = fetch,
  mandar = mandarConAvance,
  esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
}: OpcionesDeSubir): Promise<ResultadoDeSubir> {
  const falla = (motivo: MotivoDeFalla, mensaje: string = MENSAJES[motivo]): ResultadoDeSubir => ({
    ok: false,
    motivo,
    mensaje,
  });
  if (video.size > MAXIMO_BYTES) return falla("muy_pesado");

  for (let intento = 0; ; intento++) {
    try {
      const subida = await preguntar(pedir, { paso: "pedir", vacanteId });
      if (subida.tipo === "error")
        return falla("sin_conexion", subida.mensaje ?? MENSAJES.sin_conexion);
      if (!subida.uid || !subida.url) return falla(esMotivo(subida.tipo) ? subida.tipo : "sesion");

      const cuerpo = new FormData();
      cuerpo.append("file", video, "video");
      // Si se corta la red, el archivo pudo haber llegado completo: se pregunta antes de repetirlo.
      const estado = await mandar(subida.url, cuerpo, alAvanzar).catch(() => 0);
      if (estado >= 400 && estado < 500) return falla("no_sirve");
      const llego = await preguntar(pedir, { paso: "confirmar", uid: subida.uid });
      if (llego.tipo === "listo") return { ok: true };
      if (llego.tipo === "no_sirve") return falla("no_sirve");
    } catch {
      // Sin red: se intenta otra vez.
    }
    const espera = ESPERAS_MS[intento];
    if (espera === undefined) return falla("sin_conexion");
    alAvanzar(0);
    await esperar(espera);
  }
}

const esMotivo = (tipo: string): tipo is MotivoDeFalla => Object.hasOwn(MENSAJES, tipo);

type Respuesta = { tipo: string; uid?: string; url?: string; mensaje?: string };

async function preguntar(pedir: typeof fetch, datos: Record<string, string>): Promise<Respuesta> {
  const respuesta = await pedir("/video/subir", {
    method: "POST",
    body: new URLSearchParams(datos),
    // Sin sesión, el servidor manda a /entrar: aquí solo importa saberlo.
    redirect: "manual",
  });
  if (respuesta.type === "opaqueredirect") return { tipo: "sesion" };
  // Lo que se arregla esperando un poco se intenta de nuevo; lo demás trae su mensaje.
  if (respuesta.status >= 500 && respuesta.status !== 503) throw new Error("servidor");
  const cuerpo = (await respuesta.json()) as Respuesta & { error?: { mensaje: string } };
  return cuerpo.error ? { tipo: "error", mensaje: cuerpo.error.mensaje } : cuerpo;
}

/** Con XMLHttpRequest porque fetch no dice cuánto lleva subido. */
const mandarConAvance: Mandar = (url, cuerpo, alAvanzar) =>
  new Promise((listo, fallo) => {
    const x = new XMLHttpRequest();
    x.open("POST", url);
    x.upload.onprogress = (e) => {
      if (e.lengthComputable) alAvanzar(Math.round((e.loaded / e.total) * 100));
    };
    x.onload = () => listo(x.status);
    x.onerror = () => fallo(new Error("red"));
    x.send(cuerpo);
  });
