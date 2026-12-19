import { describe, expect, it } from "vitest";
import { loader } from "./salud";

type Argumentos = Parameters<typeof loader>[0];

function argumentos(ambiente: string): Argumentos {
  return {
    request: new Request("http://localhost/api/salud"),
    params: {},
    context: { cloudflare: { env: { AMBIENTE: ambiente } } },
  } as unknown as Argumentos;
}

describe("GET /api/salud", () => {
  it("responde ok con el ambiente y sin caché", async () => {
    const respuesta = loader(argumentos("staging"));
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
    expect(await respuesta.json()).toEqual({ ok: true, ambiente: "staging" });
  });
});
