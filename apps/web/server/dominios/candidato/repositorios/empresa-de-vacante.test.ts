import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioEmpresaDeVacante } from "./empresa-de-vacante";

describe("la empresa de una vacante, desde la base (D-135)", () => {
  const repoCon = (respuesta: { data: unknown; error: unknown }) => {
    const cliente = {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => respuesta }) }) }),
    } as unknown as SupabaseClient;
    return crearRepositorioEmpresaDeVacante({} as Sesion, {}, cliente);
  };

  it("traduce la fila", async () => {
    const data = {
      organizaciones: { nombre_comercial: "Fonda Ficticia", estado_verificacion: "en_revision" },
      sucursales: {
        nombre_corto: null,
        nombre_propio: null,
        domicilio: null,
        estado_verificacion: "pendiente",
      },
    };
    expect(await repoCon({ data, error: null }).deVacante("x")).toEqual({
      nombreComercial: "Fonda Ficticia",
      nombreCorto: null,
      nombrePropio: null,
      domicilio: null,
      verificada: false,
      domicilioVerificado: false,
    });
  });

  it("si RLS ya no la deja ver, null", async () => {
    expect(await repoCon({ data: null, error: null }).deVacante("x")).toBeNull();
  });

  it("si la base falla, lanza sin detalles", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(repoCon({ data: null, error: { code: "42501" } }).deVacante("x")).rejects.toThrow(
      "Falló leer la empresa de la vacante",
    );
    callar.mockRestore();
  });
});
