import { expect, it } from "vitest";
import { entornoDePrueba } from "../../../server/nucleo/pruebas/apoyo";
import { action } from "./medicion";

const ORIGEN = "https://app.inarimex.test";
const mandar = async (cuerpo: string, encabezados: object = { Origin: ORIGEN }, env = {}) => {
  const respuesta = await action({
    request: new Request(`${ORIGEN}/api/medicion`, {
      method: "POST",
      headers: { ...encabezados },
      body: cuerpo,
    }),
    params: {},
    context: { cloudflare: { env: { ...entornoDePrueba, ...env } } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any);
  return respuesta.status;
};

// Ninguna llega a la base: si llegara, fallaría por red.
it("rechaza lo que viene de otro sitio, lo enorme y lo que no se entiende", async () => {
  expect(await mandar("{}", { Origin: "https://malo.test" })).toBe(403);
  expect(await mandar("{}", { Origin: ORIGEN, "Content-Length": "999999" })).toBe(413);
  expect(await mandar("{}")).toBe(400);
});

it("tiene límite por conexión", async () => {
  const LIMITE_MEDICION = { limit: async () => ({ success: false }) };
  expect(await mandar("{}", undefined, { LIMITE_MEDICION })).toBe(429);
});
