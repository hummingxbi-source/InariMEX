import { expect, it, vi } from "vitest";
import { entornoDePrueba } from "../../../server/nucleo/pruebas/apoyo";
import { action } from "./correos";

const mandar = (env: object, encabezados = {}) =>
  action({
    request: new Request("https://app.inarimex.test/api/correos", {
      method: "POST",
      headers: encabezados,
      body: "{}",
    }),
    params: {},
    context: { cloudflare: { env } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any);

it("sin firma de Resend no hace nada", async () => {
  expect((await mandar(entornoDePrueba)).status).toBe(400);
});

it("sin el secreto configurado rechaza todo y lo deja en el registro", async () => {
  const registro = vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await mandar({ ...entornoDePrueba, AMBIENTE: "produccion" })).status).toBe(400);
  expect(registro).toHaveBeenCalledWith("rebotes_sin_configurar");
});

it("no lee cuerpos enormes", async () => {
  expect((await mandar(entornoDePrueba, { "Content-Length": "99999999" })).status).toBe(413);
});
