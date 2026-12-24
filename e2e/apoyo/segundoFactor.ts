import { createHmac } from "node:crypto";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** El código que mostraría la app autenticadora (RFC 6238: SHA-1, 6 números, 30 segundos). */
export function codigoTotp(clave: string, ahora = Date.now()): string {
  const bits = [...clave].map((c) => ALFABETO.indexOf(c).toString(2).padStart(5, "0")).join("");
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  const vuelta = Buffer.alloc(8);
  vuelta.writeBigUInt64BE(BigInt(Math.floor(ahora / 30_000)));
  const firma = createHmac("sha1", bytes).update(vuelta).digest();
  const numero = firma.readUInt32BE(firma.readUInt8(19) & 15) & 0x7fffffff;
  return String(numero % 1_000_000).padStart(6, "0");
}
