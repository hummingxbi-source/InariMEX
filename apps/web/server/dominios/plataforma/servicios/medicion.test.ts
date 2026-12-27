import { describe, expect, it } from "vitest";
import { leerMedicion } from "./medicion";

const leer = (datos: object) => leerMedicion(JSON.stringify(datos));

describe("leerMedicion", () => {
  it("acepta medidas y errores", () => {
    const medidas = [{ que: "LCP", valor: 1234.5 }];
    expect(leer({ ruta: "(publico)/entrar", medidas })).toEqual({
      ruta: "(publico)/entrar",
      medidas,
      error: null,
    });
  });

  it("le quita al error los datos personales y lo corta", () => {
    const r = leer({
      ruta: "cuenta/inicio",
      error: {
        texto: `No existe ana@correo.test ${"x".repeat(900)}`,
        donde: "/assets/a-1.js:1:20",
      },
    });
    expect(r?.error?.texto).toMatch(/^No existe \[correo\] x+$/);
    expect(r?.error?.texto).toHaveLength(300);
  });

  it.each([
    [
      "una dirección con parámetros",
      { ruta: "/x?correo=ana", medidas: [{ que: "LCP", valor: 1 }] },
    ],
    ["otra medida", { ruta: "x", medidas: [{ que: "FID", valor: 1 }] }],
    ["un valor negativo", { ruta: "x", medidas: [{ que: "LCP", valor: -1 }] }],
    [
      "un archivo de otro sitio",
      { ruta: "x", error: { texto: "a", donde: "https://malo.test/a.js" } },
    ],
    ["nada que anotar", { ruta: "x" }],
  ])("no acepta %s", (_, datos) => {
    expect(leer(datos)).toBeNull();
  });

  it("no falla con algo que no es JSON", () => {
    expect(leerMedicion("<x>")).toBeNull();
  });
});
