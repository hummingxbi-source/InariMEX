import { describe, expect, it } from "vitest";
import { dispositivoDe, nombreDeDispositivo } from "./dispositivo";

const con = (cookie?: string) =>
  new Request("https://app.inarimex.test/", cookie ? { headers: { Cookie: cookie } } : {});

describe("dispositivoDe", () => {
  it("reconoce al mismo navegador y no guarda el valor de su cookie", async () => {
    const primera = await dispositivoDe(con());
    const [par = ""] = primera.setCookie.split(";");
    expect((await dispositivoDe(con(`otra=1; ${par}`))).huella).toBe(primera.huella);
    expect(primera.huella).toMatch(/^[0-9a-f]{64}$/);
    expect(primera.huella).not.toContain(par.split("=")[1]);
    expect(primera.setCookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
  });

  it("una cookie inventada o la de otro navegador dan otra huella", async () => {
    const { huella } = await dispositivoDe(con());
    expect((await dispositivoDe(con())).huella).not.toBe(huella);
    const mala = await dispositivoDe(con("__Host-dispositivo=<script>"));
    expect(mala.setCookie).not.toContain("script");
  });
});

it.each([
  [
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
    "Chrome en Android",
  ],
  [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
    "Safari en iPhone",
  ],
  [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1",
    "Chrome en iPhone",
  ],
  [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
    "Edge en Windows",
  ],
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0",
    "Firefox en Mac",
  ],
  ["curl/8", "Un navegador"],
  [null, "Un navegador"],
])("nombra %s", (agente, nombre) => {
  expect(nombreDeDispositivo(agente)).toBe(nombre);
});
