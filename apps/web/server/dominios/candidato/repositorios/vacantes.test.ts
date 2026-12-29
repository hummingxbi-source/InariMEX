import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioVacantesDelCandidato } from "./vacantes";

// Los filtros y el orden se prueban en 110_vacantes_del_candidato (pgTAP).

function repoCon(respuesta: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async (_nombre: string, _datos: Record<string, unknown>) => respuesta);
  const cliente = { rpc } as unknown as SupabaseClient;
  return { rpc, repo: crearRepositorioVacantesDelCandidato({} as Sesion, {}, cliente) };
}

const FILA = {
  id: "v1",
  titulo: "Mesera",
  empresa_nombre: "Fonda Ficticia",
  tiene_logo: false,
  municipio: "Toluca",
  sueldo_min: 9000,
  sueldo_max: null,
  turno: "mixto",
  coincidencia: null,
  publicada_en: "2026-12-20T12:00:00.123456+00:00",
  total: 31,
};

describe("vacantes del candidato, desde la base (D-181)", () => {
  it("traduce la página y dice cuántas hay en total", async () => {
    const { repo } = repoCon({ data: [FILA], error: null });
    expect(await repo.buscar({})).toEqual({
      total: 31,
      vacantes: [
        {
          id: "v1",
          titulo: "Mesera",
          empresaNombre: "Fonda Ficticia",
          empresaTieneLogo: false,
          municipio: "Toluca",
          sueldoMin: 9000,
          sueldoMax: null,
          turno: "mixto",
          porcentaje: null,
          publicadaEn: "2026-12-20T12:00:00.123456+00:00",
        },
      ],
    });
  });

  it("para la página siguiente, una de otro sector va después de todas las que tienen porcentaje", async () => {
    const { repo, rpc } = repoCon({ data: [], error: null });
    const publicadaEn = "2026-12-20T12:00:00Z";
    await repo.buscar({ despues: { porcentaje: null, publicadaEn, id: "v1" } });
    expect(rpc.mock.calls[0]?.[1]).toMatchObject({
      p_despues_coincidencia: -1,
      p_despues_fecha: publicadaEn,
      p_despues_id: "v1",
    });
  });

  it("nunca manda de quién son: la base lo saca de la sesión", async () => {
    const { repo, rpc } = repoCon({ data: [], error: null });
    expect(await repo.buscar({ texto: "cocina" })).toEqual({ total: 0, vacantes: [] });
    expect(JSON.stringify(rpc.mock.calls[0])).not.toContain("candidato");
  });

  it("si la base falla, lanza sin detalles", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    const { repo } = repoCon({ data: null, error: { code: "42501", message: "secreto" } });
    await expect(repo.buscar({})).rejects.toThrow("Falló leer las vacantes");
    await expect(repo.resumen(40, 85)).rejects.toThrow("Falló leer las vacantes");
    callar.mockRestore();
  });
});
