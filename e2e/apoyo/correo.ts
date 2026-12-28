import { type APIRequestContext, expect } from "@playwright/test";

const BUZON = "http://127.0.0.1:55324/api/v1";

/** El correo más reciente que le llegó a esa dirección en el buzón local (Mailpit). */
export async function ultimoCorreo(para: string): Promise<string> {
  let texto = "";
  await expect(async () => {
    const consulta = new URLSearchParams({ query: `to:"${para}"`, limit: "1" });
    const lista = (await (await fetch(`${BUZON}/search?${consulta}`)).json()) as {
      messages: { ID: string }[];
    };
    const id = lista.messages[0]?.ID;
    expect(id, "todavía no llega el correo").toBeTruthy();
    const correo = (await (await fetch(`${BUZON}/message/${id}`)).json()) as { HTML: string };
    texto = correo.HTML;
  }).toPass({ timeout: 15_000 });
  return texto;
}

export async function codigoDelCorreo(para: string): Promise<string> {
  const codigo = /(?<![\w#])\d{6}(?!\w)/.exec(await ultimoCorreo(para))?.[0];
  if (!codigo) throw new Error("El correo no trae código");
  return codigo;
}

export async function enlaceDelCorreo(para: string): Promise<string> {
  const enlace = /href="([^"]*token_hash=[^"]+)"/.exec(await ultimoCorreo(para))?.[1];
  if (!enlace) throw new Error("El correo no trae enlace");
  return enlace.replaceAll("&amp;", "&");
}

/** Los borra al terminar, para no llenar el buzón de quien está trabajando. */
export async function borrarCorreos(para: string): Promise<void> {
  const consulta = new URLSearchParams({ query: `to:"${para}"` });
  await fetch(`${BUZON}/search?${consulta}`, { method: "DELETE" });
}

/** Corre una tarea programada, como lo hace Cloudflare a su hora. */
export async function correrTarea(request: APIRequestContext, cron: string) {
  const r = await request.get(`/cdn-cgi/handler/scheduled?cron=${encodeURIComponent(cron)}`);
  expect(r.status()).toBe(200);
}

export type Correo = {
  id: string;
  texto: string;
  adjuntos: { PartID: string; FileName: string; ContentType: string }[];
};

/** Espera un correo por su asunto. */
export async function correoDe(
  request: APIRequestContext,
  para: string,
  asunto: RegExp,
): Promise<Correo> {
  let id = "";
  await expect
    .poll(
      async () => {
        await correrTarea(request, "* * * * *");
        const r = await request.get(`${BUZON}/search`, { params: { query: `to:${para}` } });
        const { messages } = (await r.json()) as { messages: { ID: string; Subject: string }[] };
        id = messages.find((m) => asunto.test(m.Subject))?.ID ?? "";
        return id;
      },
      { timeout: 30_000, intervals: [1000] },
    )
    .not.toBe("");
  const correo = (await (await request.get(`${BUZON}/message/${id}`)).json()) as {
    Text: string;
    Attachments: Correo["adjuntos"];
  };
  return { id, texto: correo.Text, adjuntos: correo.Attachments };
}

/** El contenido de un archivo adjunto. */
export async function adjuntoDe(request: APIRequestContext, { id }: Correo, parte: string) {
  return (await request.get(`${BUZON}/message/${id}/part/${parte}`)).text();
}
