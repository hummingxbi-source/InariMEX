import { describe, expect, it } from "vitest";
import { armarCorreo } from "./index";

const URL_APP = "https://app.prueba.test";
const verificacion = {
  empresa: "Clínica Prueba",
  que: "empresa",
  sucursal: null,
  resultado: "correccion_pedida",
  motivo: "Falta el número exterior",
};

function armar(tipo: string, datos: unknown) {
  const correo = armarCorreo(tipo, datos, URL_APP);
  if (!correo) throw new Error("No se armó el correo");
  return correo;
}

describe("armarCorreo", () => {
  it("dice lo mismo en HTML y en texto, con un solo botón", () => {
    const c = armar("verificacion_resuelta", verificacion);
    for (const cuerpo of [c.html, c.texto]) {
      expect(cuerpo).toContain("Falta el número exterior");
      expect(cuerpo).toContain(`${URL_APP}/empresa/verificacion`);
    }
    expect(c.html.match(/<a /g)).toHaveLength(1);
  });

  it.each([
    ["empresa", "aprobada", null, "Aprobamos Clínica Prueba"],
    ["sucursal", "aprobada", "Neza", "Aprobamos la sucursal Neza"],
    ["rfc", "rechazada", null, "No pudimos aprobar tu nuevo RFC"],
  ])("explica el resultado de %s %s", (que, resultado, sucursal, asunto) => {
    expect(
      armar("verificacion_resuelta", { ...verificacion, que, resultado, sucursal }).asunto,
    ).toBe(asunto);
  });

  it("invita con rol y sucursal", () => {
    const c = armar("invitacion_equipo", {
      empresa: "Clínica",
      sucursal: "Neza",
      rol: "encargado",
    });
    expect(c.texto).toContain("encargado de sucursal en Neza");
    expect(c.texto).toContain(`${URL_APP}/registro`);
  });

  it("distingue la solicitud de su recordatorio", () => {
    const datos = { empresa: "Clínica", persona: "Ana Prueba", recordatorio: false };
    expect(armar("acceso_solicitado", datos).asunto).toBe("Ana Prueba pide entrar a Clínica");
    expect(armar("acceso_solicitado", { ...datos, recordatorio: true }).asunto).toContain(
      "sigue esperando",
    );
  });

  it("no deja meter HTML ni encabezados con un nombre", () => {
    const c = armar("acceso_solicitado", {
      empresa: "Clínica",
      persona: 'Ana\r\nBcc: x@prueba.test <a href="https://malo.test">',
      recordatorio: false,
    });
    expect(c.asunto).not.toMatch(/[\r\n]/);
    expect(c.html).not.toContain('href="https://malo.test"');
    expect(c.html.match(/<a /g)).toHaveLength(1);
  });

  it("no arma un correo incompleto ni de un tipo desconocido", () => {
    expect(armarCorreo("invitacion_equipo", {}, URL_APP)).toBeNull();
    expect(armarCorreo("toString", {}, URL_APP)).toBeNull();
  });
});
