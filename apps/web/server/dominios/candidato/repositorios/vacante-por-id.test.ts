import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioVacantePorId } from "./vacante-por-id";

const FILA = {
  id: "v1",
  titulo: "Cocinero o cocinera de línea",
  sector: "restaurantes",
  area: null,
  plazas: null,
  descripcion: "Cocina caliente.",
  sueldo_min: 11000,
  sueldo_max: 13000,
  jornada: null,
  horas_semana: null,
  campos_sector: {},
  turno: "vespertino",
  horario: null,
  contrato: "planta",
  prestaciones: null,
  municipio: "Toluca",
  direccion: "Calle Ficticia 10",
  mostrar_direccion: false,
  escolaridad_min: null,
  experiencia_min_meses: null,
  habilidades: null,
  pide_video: false,
  pregunta_video: null,
  publicada_en: "2026-12-20T12:00:00Z",
  vence_en: "2027-01-20T12:00:00Z",
  slug: "cocinero",
  organizaciones: { nombre_comercial: "Fonda Ficticia", logo_path: "e1/logo.webp" },
};

function repoCon(respuesta: { data: unknown; error: unknown }) {
  const pedido: unknown[] = [];
  const cliente = {
    from: (tabla: string) => ({
      select: () => ({
        eq: (columna: string, valor: string) => {
          pedido.push(tabla, columna, valor);
          return { maybeSingle: async () => respuesta };
        },
      }),
    }),
  } as unknown as SupabaseClient;
  return { repo: crearRepositorioVacantePorId({} as Sesion, {}, cliente), pedido };
}

describe("una vacante por su id (D-180)", () => {
  it("la pide por id, no la busca en una lista", async () => {
    const { repo, pedido } = repoCon({ data: FILA, error: null });
    expect(await repo.leer("v1")).toMatchObject({
      id: "v1",
      empresaNombre: "Fonda Ficticia",
      empresaTieneLogo: true,
      plazas: 1,
      jornada: "tiempo_completo",
      camposSector: null,
      prestaciones: [],
      habilidades: [],
      experienciaMinMeses: 0,
    });
    expect(pedido).toEqual(["vacantes", "id", "v1"]);
  });

  it("no entrega la dirección si la empresa eligió enseñar solo el municipio", async () => {
    const oculta = repoCon({ data: FILA, error: null });
    expect((await oculta.repo.leer("v1"))?.direccion).toBeNull();
    const visible = repoCon({ data: { ...FILA, mostrar_direccion: true }, error: null });
    expect((await visible.repo.leer("v1"))?.direccion).toBe("Calle Ficticia 10");
  });

  it("si RLS no la deja ver, null", async () => {
    expect(await repoCon({ data: null, error: null }).repo.leer("v1")).toBeNull();
  });

  it("si la base falla, lanza sin detalles", async () => {
    const callar = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(repoCon({ data: null, error: { code: "42501" } }).repo.leer("v1")).rejects.toThrow(
      "Falló leer la vacante",
    );
    callar.mockRestore();
  });
});
