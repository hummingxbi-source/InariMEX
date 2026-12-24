import { expect } from "@playwright/test";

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
