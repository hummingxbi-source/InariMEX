import { describe, expect, it } from "vitest";
import { Prohibido } from "./errores";
import { verificarOrigen } from "./origen";

const URL_APP = "https://app.inarimex.com/candidato/cv";

function peticion(metodo: string, encabezados: Record<string, string> = {}) {
  return new Request(URL_APP, { method: metodo, headers: encabezados });
}

describe("verificarOrigen", () => {
  it("deja pasar GET sin revisar", () => {
    expect(() => verificarOrigen(peticion("GET"))).not.toThrow();
  });

  it("acepta POST de nuestro propio origen", () => {
    expect(() =>
      verificarOrigen(peticion("POST", { Origin: "https://app.inarimex.com" })),
    ).not.toThrow();
  });

  it("rechaza POST de otro sitio", () => {
    expect(() => verificarOrigen(peticion("POST", { Origin: "https://malo.example" }))).toThrow(
      Prohibido,
    );
    expect(() => verificarOrigen(peticion("DELETE", { Origin: "https://inarimex.com" }))).toThrow(
      Prohibido,
    );
  });

  it("sin Origin solo acepta si el navegador dice same-origin", () => {
    expect(() =>
      verificarOrigen(peticion("POST", { "Sec-Fetch-Site": "same-origin" })),
    ).not.toThrow();
    expect(() => verificarOrigen(peticion("POST", { "Sec-Fetch-Site": "cross-site" }))).toThrow(
      Prohibido,
    );
    expect(() => verificarOrigen(peticion("POST"))).toThrow(Prohibido);
  });
});
