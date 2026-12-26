import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioInvitaciones } from "./invitaciones";

function clienteQueLee(respuesta: { data: unknown; error: unknown }) {
  const consulta = {
    select: vi.fn(() => consulta),
    eq: vi.fn(() => consulta),
    gt: vi.fn(() => consulta),
    order: vi.fn(() => consulta),
    limit: vi.fn(async () => respuesta),
  };
  return { consulta, cliente: { from: vi.fn(() => consulta) } as unknown as SupabaseClient };
}
const repoCon = (cliente: SupabaseClient) =>
  crearRepositorioInvitaciones({} as Sesion, {}, cliente);

describe("invitaciones: lectura", () => {
  it("solo pide las que no ha contestado y no han vencido", async () => {
    const { consulta, cliente } = clienteQueLee({
      data: [
        {
          id: "i1",
          vacante_id: "v1",
          vence_en: "2027-01-09T18:00:00+00:00",
          vacantes: {
            titulo: "Enfermera",
            organizaciones: { nombre_comercial: "Clínica Ficticia", logo_path: "x/logo.webp" },
            sucursales: { nombre_corto: null, nombre_propio: null },
          },
        },
      ],
      error: null,
    });
    expect(await repoCon(cliente).vigentes()).toEqual([
      {
        id: "i1",
        vacanteId: "v1",
        titulo: "Enfermera",
        nombreComercial: "Clínica Ficticia",
        nombreCorto: null,
        nombrePropio: null,
        tieneLogo: true,
        venceEn: "2027-01-09T18:00:00+00:00",
      },
    ]);
    expect(consulta.eq).toHaveBeenCalledWith("estado", "enviada");
    expect(consulta.gt).toHaveBeenCalledWith("vence_en", expect.any(String));
  });
});

describe("invitaciones: No me interesa", () => {
  const conError = (error: unknown) =>
    repoCon({ rpc: async () => ({ error }) } as unknown as SupabaseClient);

  it("sí, y no cuando no es suya o ya la contestó", async () => {
    expect(await conError(null).rechazar("i1")).toBe(true);
    expect(await conError({ code: "42501", hint: "sin_permiso" }).rechazar("i1")).toBe(false);
  });

  it("cualquier otro fallo se lanza", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(conError({ code: "08006" }).rechazar("i1")).rejects.toThrow();
    callar.mockRestore();
  });
});
