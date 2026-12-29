import { redirect } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guardarConBorrador } from "./guardarConBorrador";

const borrados: string[] = [];
beforeEach(() => {
  borrados.length = 0;
  vi.stubGlobal("localStorage", { removeItem: (k: string) => borrados.push(k) });
  vi.stubGlobal("navigator", { onLine: true });
});
afterEach(() => vi.unstubAllGlobals());

const peticion = (campos: Record<string, string> = { borrador: "ana:datos", nombre: "Ana" }) =>
  new Request("http://localhost/candidato/cv/datos", {
    method: "POST",
    body: new URLSearchParams(campos),
  });
const falla = (error: unknown) => () => Promise.reject(error);

describe("guardar un paso del CV con borrador", () => {
  it("al guardar bien, borra el borrador y sigue a donde diga el servidor", async () => {
    const seguir = redirect("/candidato/cv/experiencia");
    await expect(guardarConBorrador(peticion(), falla(seguir))).rejects.toBe(seguir);
    expect(borrados).toEqual(["inarimex:borrador:ana:datos"]);
  });

  it("si se cerró la sesión, el borrador se queda", async () => {
    const entrar = redirect("/entrar?siguiente=%2Fcandidato%2Fcv%2Fdatos");
    await expect(guardarConBorrador(peticion(), falla(entrar))).rejects.toBe(entrar);
    expect(borrados).toEqual([]);
  });

  it("si el servidor rechaza algo, regresa sus errores y el borrador se queda", async () => {
    const errores = { campos: { nombre: "Escribe tu nombre" } };
    expect(await guardarConBorrador(peticion(), async () => errores)).toBe(errores);
    expect(borrados).toEqual([]);
  });

  it("sin red, se queda en la pantalla y se puede mandar solo", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const r = await guardarConBorrador(peticion(), falla(new TypeError("Failed to fetch")));
    expect(r).toMatchObject({
      data: { sinConexion: { clave: "ana:datos", seMandaSolo: true } },
      init: { status: 503 },
    });
    expect(borrados).toEqual([]);
  });

  it("si la red falló a medio envío, no se repite solo: pudo haber llegado", async () => {
    const r = await guardarConBorrador(peticion(), falla(new TypeError("Failed to fetch")));
    expect(r).toMatchObject({ data: { sinConexion: { seMandaSolo: false } } });
  });

  it("otras fallas y los formularios sin borrador siguen igual", async () => {
    const otra = new Error("otra cosa");
    await expect(guardarConBorrador(peticion(), falla(otra))).rejects.toBe(otra);
    const red = new TypeError("Failed to fetch");
    await expect(guardarConBorrador(peticion({ id: "1" }), falla(red))).rejects.toBe(red);
  });
});
