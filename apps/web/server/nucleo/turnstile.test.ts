import { describe, expect, it, vi } from "vitest";
import { verificarTurnstile } from "./turnstile";

const responder = (cuerpo: unknown, ok = true) =>
  vi.fn(
    async (_url: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify(cuerpo), { status: ok ? 200 : 500 }),
  );

describe("verificarTurnstile", () => {
  it("aprueba cuando Cloudflare dice success", async () => {
    const pedir = responder({ success: true });
    expect(await verificarTurnstile("tok", "secreto", "1.2.3.4", pedir)).toBe(true);
    const cuerpo = pedir.mock.calls[0]?.[1]?.body as FormData;
    expect(cuerpo.get("response")).toBe("tok");
    expect(cuerpo.get("remoteip")).toBe("1.2.3.4");
  });

  it("niega sin token, con success false, con error de red o con respuesta rara", async () => {
    expect(await verificarTurnstile("", "s", null, responder({ success: true }))).toBe(false);
    expect(await verificarTurnstile("t", "s", null, responder({ success: false }))).toBe(false);
    expect(await verificarTurnstile("t", "s", null, responder({ success: "true" }))).toBe(false);
    expect(await verificarTurnstile("t", "s", null, responder({}, false))).toBe(false);
    const caido = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
      throw new Error("sin red");
    });
    expect(await verificarTurnstile("t", "s", null, caido)).toBe(false);
  });
});
