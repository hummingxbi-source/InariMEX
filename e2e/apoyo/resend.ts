import { createHmac, randomUUID } from "node:crypto";

/** El de `SECRETO_LOCAL` en server/nucleo/correo.ts: solo sirve en local. */
const SECRETO = "solo-para-pruebas-en-local";

/** Los encabezados con los que Resend firma sus avisos. */
export function firmarComoResend(cuerpo: string): Record<string, string> {
  const id = `msg_${randomUUID()}`;
  const fecha = String(Math.floor(Date.now() / 1000));
  const firma = createHmac("sha256", SECRETO).update(`${id}.${fecha}.${cuerpo}`).digest("base64");
  return {
    "Content-Type": "application/json",
    "svix-id": id,
    "svix-timestamp": fecha,
    "svix-signature": `v1,${firma}`,
  };
}
