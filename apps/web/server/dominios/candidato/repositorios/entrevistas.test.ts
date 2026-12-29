import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioEntrevistasDelCandidato } from "./entrevistas";

function repoCon(respuesta: { data?: unknown; error: unknown }) {
  const rpc = vi.fn(async (_nombre: string, _datos: object) => respuesta);
  const cliente = { rpc } as unknown as SupabaseClient;
  return { rpc, repo: crearRepositorioEntrevistasDelCandidato({} as Sesion, {}, cliente) };
}

describe("entrevistas del candidato, desde la base (D-182)", () => {
  it("traduce la fila", async () => {
    const fila = {
      id: "e1",
      numero: 1,
      modalidad: "presencial",
      inicia_en: "2027-01-08T16:00:00+00:00",
      duracion_min: 30,
      sucursal: "Neza",
      domicilio: "Calle Uno 1, Nezahualcóyotl, CP 57000",
      domicilio_verificado: true,
      enlace: null,
      quien_recibe: "Laura",
      indicaciones: null,
      estado: "propuesta",
      puede_pedir_cambio: true,
      en_pausa: false,
    };
    const { repo } = repoCon({ data: [fila], error: null });
    expect(await repo.deLaPostulacion("p1")).toEqual([
      {
        id: "e1",
        modalidad: "presencial",
        iniciaEn: "2027-01-08T16:00:00+00:00",
        duracionMin: 30,
        sucursal: "Neza",
        domicilio: "Calle Uno 1, Nezahualcóyotl, CP 57000",
        domicilioVerificado: true,
        enlace: null,
        quienRecibe: "Laura",
        indicaciones: null,
        estado: "propuesta",
        puedePedirCambio: true,
        enPausa: false,
      },
    ]);
  });

  it("responde sin decir quién es", async () => {
    const { repo, rpc } = repoCon({ error: null });
    expect(await repo.responder("e1", "cambio_pedido", "Salgo a las 3")).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("responder_entrevista", {
      p_id: "e1",
      p_respuesta: "cambio_pedido",
      p_nota: "Salgo a las 3",
    });
  });

  it.each(["sin_permiso", "transicion_invalida", "empresa_pausada"])(
    "un rechazo esperado se devuelve: %s",
    async (motivo) => {
      const { repo } = repoCon({ error: { code: "23514", hint: motivo } });
      expect(await repo.responder("e1", "confirmada", null)).toEqual({ ok: false, motivo });
    },
  );

  it("cualquier otro fallo se lanza sin detalles", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    const { repo } = repoCon({ data: null, error: { code: "08006", hint: "algo" } });
    await expect(repo.responder("e1", "confirmada", null)).rejects.toThrow("Falló responder");
    await expect(repo.deLaPostulacion("p1")).rejects.toThrow("Falló listar");
    callar.mockRestore();
  });
});
