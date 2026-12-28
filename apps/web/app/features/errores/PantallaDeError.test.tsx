import { renderToString } from "react-dom/server";
import { UNSAFE_ErrorResponseImpl as RespuestaDeError } from "react-router";
import { describe, expect, it } from "vitest";
import { PantallaDeError } from "./PantallaDeError";

const pintar = (error: unknown) => renderToString(<PantallaDeError error={error} />);
const ZORRO = 'viewBox="80 20 345 445"';

describe("pantalla de error", () => {
  it("si la página no existe, lo dice el zorro y ofrece regresar", () => {
    const html = pintar(new RespuestaDeError(404, "Not Found", null));
    expect(html).toContain("No encontré esta página");
    expect(html).toContain(ZORRO);
    expect(html).toContain('href="/"');
    expect(html).not.toContain("Intentar de nuevo");
  });

  it("si la persona pasó el tope, le pide esperar", () => {
    const html = pintar(new RespuestaDeError(429, "", "texto del servidor"));
    expect(html).toContain("Espera un minuto");
    expect(html).toContain("Intentar de nuevo");
    expect(html).not.toContain("Algo salió mal");
  });

  it.each([
    ["una falla del código", new Error("detalle interno: tabla candidatos")],
    ["una respuesta 500", new RespuestaDeError(500, "Error", "detalle interno")],
    ["algo que no es un error", null],
  ])("con %s va sin zorro, deja reintentar y no enseña el detalle", (_, error) => {
    const html = pintar(error);
    expect(html).toContain("Algo salió mal");
    expect(html).toContain("Intentar de nuevo");
    expect(html).not.toContain(ZORRO);
    expect(html).not.toContain("detalle interno");
  });
});
