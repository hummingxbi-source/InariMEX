import { describe, expect, it, vi } from "vitest";
import { crearCorreo } from "./correo";

const mensaje = { id: "c1", para: "ana@prueba.test", asunto: "Hola", html: "<p>", texto: "Hola" };
const produccion = {
  AMBIENTE: "produccion",
  URL_APP: "https://app.prueba.test",
  RESEND_LLAVE: "re_de_prueba",
};

function conRespuesta(estado: number, cuerpo: object) {
  const pedir = vi.fn<typeof fetch>(async () => Response.json(cuerpo, { status: estado }));
  const correo = crearCorreo(produccion, pedir);
  if (!correo) throw new Error("Debía poder enviar");
  return { pedir, correo };
}

describe("crearCorreo", () => {
  it("sin llave no envía", () => {
    expect(crearCorreo({ ...produccion, RESEND_LLAVE: undefined })).toBeNull();
    expect(crearCorreo({ ...produccion, URL_APP: "http://app.prueba.test" })).toBeNull();
  });

  it("en local usa la bandeja de prueba aunque haya llave de Resend", async () => {
    const pedir = vi.fn<typeof fetch>(async () => Response.json({ ID: "m1" }));
    const correo = crearCorreo({ ...produccion, AMBIENTE: "local" }, pedir);
    expect(await correo?.enviar(mensaje)).toEqual({ ok: true, proveedorId: "m1" });
    expect(pedir.mock.calls[0]?.[0]).toBe("http://127.0.0.1:55324/api/v1/send");
  });

  it("manda el id para que Resend no repita el correo", async () => {
    const { pedir, correo } = conRespuesta(200, { id: "r1" });
    expect(await correo.enviar(mensaje)).toEqual({ ok: true, proveedorId: "r1" });
    expect(new Headers(pedir.mock.calls[0]?.[1]?.headers).get("idempotency-key")).toBe("c1");
  });

  it("lleva los encabezados de baja solo si se puede apagar", async () => {
    const { pedir, correo } = conRespuesta(200, { id: "r1" });
    await correo.enviar(mensaje);
    await correo.enviar({ ...mensaje, urlBaja: "https://app.prueba.test/avisos/baja/x" });
    const [esencial, opcional] = pedir.mock.calls.map(([, o]) => JSON.parse(String(o?.body)));
    expect(esencial.headers).toBeUndefined();
    expect(opcional.headers).toEqual({
      "List-Unsubscribe": "<https://app.prueba.test/avisos/baja/x>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("manda los adjuntos con sus acentos, igual en Resend y en local", async () => {
    const adjuntos = [{ nombre: "a.ics", tipo: "text/calendar", contenido: "Clínica" }];
    const content = Buffer.from("Clínica").toString("base64");
    const { pedir, correo } = conRespuesta(200, { id: "r1" });
    await correo.enviar({ ...mensaje, adjuntos });
    expect(JSON.parse(String(pedir.mock.calls[0]?.[1]?.body)).attachments).toEqual([
      { filename: "a.ics", content_type: "text/calendar", content },
    ]);
    const local = vi.fn<typeof fetch>(async () => Response.json({ ID: "m1" }));
    await crearCorreo({ ...produccion, AMBIENTE: "local" }, local)?.enviar({
      ...mensaje,
      adjuntos,
    });
    expect(JSON.parse(String(local.mock.calls[0]?.[1]?.body)).Attachments).toEqual([
      { Filename: "a.ics", ContentType: "text/calendar", Content: content },
    ]);
  });

  it.each([
    [422, "validation_error", true],
    [409, "invalid_idempotent_request", true],
    [409, "concurrent_idempotent_requests", false],
    [403, "invalid_permission", false],
    [429, "rate_limit_exceeded", false],
    [500, "application_error", false],
  ])("%i %s: definitivo = %s", async (estado, name, definitivo) => {
    const { correo } = conRespuesta(estado, { name, message: "ana@prueba.test" });
    expect(await correo.enviar(mensaje)).toEqual({
      ok: false,
      error: `http_${estado}_${name}`,
      definitivo,
    });
  });

  it("sin conexión se reintenta", async () => {
    const correo = crearCorreo(produccion, () => Promise.reject(new TypeError("red")));
    expect(await correo?.enviar(mensaje)).toEqual({
      ok: false,
      error: "sin_conexion",
      definitivo: false,
    });
  });
});
