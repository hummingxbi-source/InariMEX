import type { Videos } from "./video-tipos";

// Hace de Cloudflare Stream en local: recibe el archivo igual que Stream (POST con el campo `file`) y
// lo guarda en tu computadora (.wrangler). No revisa cuánto dura ni convierte el formato.

/** Lo que usamos de un bucket de R2. */
export type AlmacenLocal = Pick<R2Bucket, "put" | "get" | "head" | "delete">;

/** El tope de Stream para subir de una sola vez. */
const MAXIMO_BYTES = 200 * 1024 * 1024;
const direccion = (uid: string) => `/video/simulador/${uid}`;
const pedido = (uid: string) => `pedidos/${uid}`;
const archivo = (uid: string) => `videos/${uid}`;

export function crearSimulador(almacen: AlmacenLocal): Videos {
  return {
    async crearSubida() {
      const uid = crypto.randomUUID().replaceAll("-", "");
      await almacen.put(pedido(uid), "");
      return { uid, url: direccion(uid) };
    },
    estado: async (uid) => ((await almacen.head(archivo(uid))) ? "listo" : "falta"),
    enlace: async (uid) =>
      (await almacen.head(archivo(uid))) ? { tipo: "archivo", url: direccion(uid) } : null,
    borrar: (uid) => almacen.delete([pedido(uid), archivo(uid)]),
  };
}

/** Null fuera de local: la dirección del simulador no existe ahí. */
function almacenDe(env: object): AlmacenLocal | null {
  const { AMBIENTE, VIDEOS_LOCALES } = env as { AMBIENTE?: string; VIDEOS_LOCALES?: AlmacenLocal };
  return AMBIENTE === "local" ? (VIDEOS_LOCALES ?? null) : null;
}

/** Lo que haría Stream con el archivo: 200, o 4xx si no lo acepta. */
export async function recibirEnSimulador(env: object, uid: string, request: Request) {
  const almacen = almacenDe(env);
  if (!almacen || !(await almacen.head(pedido(uid)))) return new Response(null, { status: 404 });
  const video = (await request.formData()).get("file");
  if (!(video instanceof Blob) || !video.type.startsWith("video/") || video.size > MAXIMO_BYTES) {
    return new Response(null, { status: 400 });
  }
  await almacen.put(archivo(uid), await video.arrayBuffer(), {
    httpMetadata: { contentType: video.type },
  });
  // De un solo uso, como la de Stream.
  await almacen.delete(pedido(uid));
  return new Response(null, { status: 200 });
}

export async function verEnSimulador(env: object, uid: string): Promise<Response> {
  const video = await almacenDe(env)?.get(archivo(uid));
  if (!video) return new Response(null, { status: 404 });
  return new Response(video.body, {
    headers: { "Content-Type": video.httpMetadata?.contentType ?? "video/webm" },
  });
}
