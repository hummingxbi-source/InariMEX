import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { firmaValida } from "./firma";

const LLAVE = Buffer.from("secreto-de-prueba-de-la-firma");
const SECRETO = `whsec_${LLAVE.toString("base64")}`;
const AHORA = 1_800_000_000;
const CUERPO = '{"type": "email.bounced"}';

const firmar = (cuerpo = CUERPO, fecha = AHORA, llave = LLAVE) =>
  `v1,${createHmac("sha256", llave).update(`msg_1.${fecha}.${cuerpo}`).digest("base64")}`;
const encabezados = (firma: string, fecha: number | string = AHORA) =>
  new Headers({ "svix-id": "msg_1", "svix-timestamp": String(fecha), "svix-signature": firma });

describe("firmaValida", () => {
  it("acepta la de Resend, también junto a otra", async () => {
    expect(await firmaValida(encabezados(firmar()), CUERPO, SECRETO, AHORA)).toBe(true);
    const varias = `v1,bm8= v2,x ${firmar()}`;
    expect(await firmaValida(encabezados(varias), CUERPO, SECRETO, AHORA)).toBe(true);
  });

  it.each([
    ["cambió el cuerpo", encabezados(firmar("{}"))],
    ["es de otro secreto", encabezados(firmar(CUERPO, AHORA, Buffer.from("otro")))],
    ["ya es vieja", encabezados(firmar(CUERPO, AHORA - 301), AHORA - 301)],
    ["viene del futuro", encabezados(firmar(CUERPO, AHORA + 301), AHORA + 301)],
    ["le cambiaron la fecha", encabezados(firmar(CUERPO, AHORA - 9000), AHORA)],
    ["la fecha no es un número", encabezados(firmar(), "hoy")],
    ["no es base64", encabezados("v1,***")],
    ["no trae firma", new Headers()],
  ])("la rechaza si %s", async (_, h) => {
    expect(await firmaValida(h, CUERPO, SECRETO, AHORA)).toBe(false);
  });
});
