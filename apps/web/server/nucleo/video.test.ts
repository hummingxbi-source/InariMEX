import { describe, expect, it, vi } from "vitest";
import { ID_ANA } from "./pruebas/apoyo";
import { crearVideos } from "./video";
import { type AlmacenLocal, recibirEnSimulador, verEnSimulador } from "./video-simulado";

const UID = "b".repeat(32);

function conStream(estado = "ready", falla?: object) {
  const o = vi.fn(async (..._: unknown[]) => {
    if (falla) throw Object.assign(new Error("x"), falla);
  });
  const crear = vi.fn(async (_: StreamDirectUploadCreateParams) => ({
    id: UID,
    uploadURL: "https://upload.videodelivery.net/1",
  }));
  const token = vi.fn(async (_?: StreamSignedTokenOptions) => "llave.firmada");
  const STREAM = {
    createDirectUpload: crear,
    video: () => ({
      details: async () => {
        await o();
        return { status: { state: estado }, customerCode: "abc123" };
      },
      generateToken: token,
      delete: o,
    }),
  };
  const env = { AMBIENTE: "produccion", URL_APP: "https://app.inarimex.com", STREAM };
  const videos = crearVideos(env);
  if (!videos) throw new Error("sin videos");
  return { videos, crear, token };
}

describe("con Cloudflare Stream", () => {
  it("pide una subida privada, corta, de una persona y solo para nuestro sitio", async () => {
    const { videos, crear } = conStream();
    expect(await videos.crearSubida(ID_ANA)).toEqual({
      uid: UID,
      url: "https://upload.videodelivery.net/1",
    });
    const pedido = crear.mock.calls[0]?.[0];
    expect(pedido).toMatchObject({
      maxDurationSeconds: 62,
      creator: ID_ANA,
      requireSignedURLs: true,
      allowedOrigins: ["app.inarimex.com"],
    });
    const minutos = (Date.parse(String(pedido?.expiry)) - Date.now()) / 60_000;
    expect(minutos).toBeGreaterThan(29);
    expect(minutos).toBeLessThanOrEqual(30);
  });

  it.each([
    ["pendingupload", "falta"],
    ["queued", "listo"],
    ["inprogress", "listo"],
    ["ready", "listo"],
    ["error", "no_sirve"],
  ])("%s es %s", async (de, a) => {
    expect(await conStream(de).videos.estado(UID)).toBe(a);
  });

  it("el enlace lleva una llave que caduca en una hora, nunca el identificador", async () => {
    const { videos, token } = conStream();
    const enlace = await videos.enlace(UID);
    expect(enlace).toEqual({
      tipo: "marco",
      url: "https://customer-abc123.cloudflarestream.com/llave.firmada/iframe",
    });
    const vence = token.mock.calls[0]?.[0]?.expiresAt as Date;
    expect(vence.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
  });

  it.each([[{ name: "NotFoundError" }], [{ statusCode: 404 }]])(
    "si ya no existe, no es un error (%o)",
    async (falla) => {
      const { videos } = conStream("ready", falla);
      expect(await videos.estado(UID)).toBe("falta");
      expect(await videos.enlace(UID)).toBeNull();
      await expect(videos.borrar(UID)).resolves.toBeUndefined();
    },
  );

  it("cualquier otra falla sí lo es", async () => {
    const { videos } = conStream("ready", { name: "InternalError", statusCode: 500 });
    await expect(videos.borrar(UID)).rejects.toThrow();
  });

  it("sin cuenta de Stream o sin la dirección de la app, no hay videos", () => {
    const URL_APP = "https://app.inarimex.com";
    expect(crearVideos({ AMBIENTE: "staging", URL_APP })).toBeNull();
    expect(crearVideos({ AMBIENTE: "staging", URL_APP: "PENDIENTE", STREAM: {} })).toBeNull();
    // El simulador no se enciende fuera de local ni por error.
    expect(crearVideos({ AMBIENTE: "produccion", URL_APP, VIDEOS_LOCALES: {} })).toBeNull();
  });
});

/** Un bucket de mentira, en memoria. */
function almacen() {
  const datos = new Map<string, { bytes: ArrayBuffer; tipo?: string | undefined }>();
  const falso = {
    async put(llave: string, bytes: ArrayBuffer | string, o?: R2PutOptions) {
      const tipo = (o?.httpMetadata as R2HTTPMetadata | undefined)?.contentType;
      const b = typeof bytes === "string" ? new ArrayBuffer(0) : bytes;
      datos.set(llave, { bytes: b, tipo });
    },
    head: async (llave: string) => (datos.has(llave) ? {} : null),
    async get(llave: string) {
      const d = datos.get(llave);
      return d && { body: d.bytes, httpMetadata: { contentType: d.tipo } };
    },
    async delete(llaves: string[] | string) {
      for (const l of [llaves].flat()) datos.delete(l);
    },
  };
  return falso as unknown as AlmacenLocal;
}

describe("simulador local", () => {
  const env = () => ({ AMBIENTE: "local", VIDEOS_LOCALES: almacen() });
  const archivo = (tipo = "video/webm") => {
    const cuerpo = new FormData();
    cuerpo.append("file", new Blob(["grabado"], { type: tipo }), "video");
    return new Request("http://localhost/x", { method: "POST", body: cuerpo });
  };

  it("recibe, entrega y borra, igual que Stream", async () => {
    const e = env();
    const videos = crearVideos(e);
    if (!videos) throw new Error("sin videos");
    const { uid, url } = await videos.crearSubida(ID_ANA);
    expect(uid).toMatch(/^[a-f0-9]{32}$/);
    expect(await videos.estado(uid)).toBe("falta");
    expect(await videos.enlace(uid)).toBeNull();

    expect((await recibirEnSimulador(e, uid, archivo("text/html"))).status).toBe(400);
    expect((await recibirEnSimulador(e, uid, archivo())).status).toBe(200);
    expect(await videos.estado(uid)).toBe("listo");
    expect(await videos.enlace(uid)).toEqual({ tipo: "archivo", url });
    const visto = await verEnSimulador(e, uid);
    expect(visto.headers.get("Content-Type")).toBe("video/webm");
    expect(await visto.text()).toBe("grabado");
    // La dirección es de un solo uso.
    expect((await recibirEnSimulador(e, uid, archivo())).status).toBe(404);

    await videos.borrar(uid);
    expect((await verEnSimulador(e, uid)).status).toBe(404);
  });

  it("fuera de local no recibe ni entrega nada", async () => {
    for (const AMBIENTE of ["staging", "produccion"]) {
      const e = { ...env(), AMBIENTE };
      expect((await recibirEnSimulador(e, UID, archivo())).status).toBe(404);
      expect((await verEnSimulador(e, UID)).status).toBe(404);
    }
  });
});
