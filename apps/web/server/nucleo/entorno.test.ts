import { describe, expect, it } from "vitest";
import { leerEntorno } from "./entorno";
import { entornoDePrueba } from "./pruebas/apoyo";

describe("leerEntorno", () => {
  it("acepta un entorno completo", () => {
    expect(leerEntorno({ ...entornoDePrueba }).AMBIENTE).toBe("local");
  });

  it("dice qué falta sin mostrar valores", () => {
    const { SESION_SECRETO: _, ...sinSecreto } = entornoDePrueba;
    expect(() => leerEntorno({ ...sinSecreto, SUPABASE_LLAVE_SERVICIO: "corta" })).toThrow(
      /SUPABASE_LLAVE_SERVICIO, SESION_SECRETO|SESION_SECRETO, SUPABASE_LLAVE_SERVICIO/,
    );
    try {
      leerEntorno({ ...sinSecreto, SUPABASE_LLAVE_SERVICIO: "corta" });
    } catch (error) {
      expect(String(error)).not.toContain("llave-publica-de-prueba");
    }
  });

  it("exige un secreto de sesión de 32 bytes", () => {
    expect(() => leerEntorno({ ...entornoDePrueba, SESION_SECRETO: btoa("corto") })).toThrow(
      /SESION_SECRETO/,
    );
  });
});
