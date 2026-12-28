import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import type { Page } from "@playwright/test";

const NOMBRE = "__Host-sesion";
type Tiempos = { creadaEn: number; expiraEn: number };

/** Cambia las fechas de la sesión abierta, como si hubiera pasado el tiempo. Solo en local. */
export async function envejecerSesion(page: Page, cambiar: (antes: Tiempos) => Partial<Tiempos>) {
  const archivo = readFileSync(new URL("../../apps/web/.dev.vars", import.meta.url), "utf8");
  const llave = Buffer.from(parseEnv(archivo).SESION_SECRETO ?? "", "base64");
  const cookie = (await page.context().cookies()).find((c) => c.name === NOMBRE);
  const [version, iv, texto] = cookie?.value.split(".") ?? [];
  if (!cookie || !iv || !texto) throw new Error("No hay sesión abierta");

  const bytes = Buffer.from(texto, "base64url");
  const lector = createDecipheriv("aes-256-gcm", llave, Buffer.from(iv, "base64url"))
    .setAAD(Buffer.from(NOMBRE))
    .setAuthTag(bytes.subarray(-16));
  const claro = Buffer.concat([lector.update(bytes.subarray(0, -16)), lector.final()]);
  const sesion = JSON.parse(claro.toString()) as Tiempos;

  const nuevoIv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", llave, nuevoIv).setAAD(Buffer.from(NOMBRE));
  const cifrado = Buffer.concat([
    cifrador.update(JSON.stringify({ ...sesion, ...cambiar(sesion) })),
    cifrador.final(),
    cifrador.getAuthTag(),
  ]);
  const value = `${version}.${nuevoIv.toString("base64url")}.${cifrado.toString("base64url")}`;
  await page.context().addCookies([{ ...cookie, value }]);
}
