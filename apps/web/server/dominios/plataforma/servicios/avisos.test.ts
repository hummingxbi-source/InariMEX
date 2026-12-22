import { describe, expect, it, vi } from "vitest";
import type { AvisoGuardado } from "../repositorios/avisos";
import { crearServicioAvisos } from "./avisos";

const POSTULACION = "e2000000-0000-4000-8000-000000000001";
const AHORA = new Date("2026-12-23T01:00:00Z"); // 22 de diciembre, 7 de la noche en México

const guardado = (cambios: Partial<AvisoGuardado> = {}): AvisoGuardado => ({
  id: "a",
  tipo: "postulacion_movida",
  datos: { id: POSTULACION, titulo: "Enfermera", empresa: "Clínica Prueba", estado: "vista" },
  creado_en: "2026-12-22T15:00:00.123456+00:00",
  leido_en: null,
  ...cambios,
});

function preparar(guardados: AvisoGuardado[]) {
  const repo = {
    ultimos: vi.fn(async () => guardados),
    sinLeer: vi.fn(async () => 0),
    marcarLeidos: vi.fn(async () => {}),
  };
  return crearServicioAvisos(repo, () => AHORA);
}

describe("centro de avisos", () => {
  it("usa el texto y el destino del correo", async () => {
    expect(await preparar([guardado()]).lista()).toEqual({
      avisos: [
        {
          id: "a",
          titulo: "Clínica Prueba ya vio tu postulación",
          nota: null,
          ruta: `/candidato/postulaciones/${POSTULACION}`,
          cuando: "Hoy",
          nuevo: true,
        },
      ],
      hasta: "2026-12-22T15:00:00.123456+00:00",
    });
  });

  it.each([
    ["2026-12-22T06:30:00Z", "Hoy"],
    ["2026-12-22T05:30:00Z", "Ayer"],
    ["2026-12-18T18:00:00Z", "18 de diciembre"],
  ])("cuenta los días con la hora de México: %s es %s", async (creado_en, cuando) => {
    const { avisos } = await preparar([guardado({ creado_en })]).lista();
    expect(avisos[0]?.cuando).toBe(cuando);
  });

  it("si todo está leído, no hay nada que marcar", async () => {
    const { avisos, hasta } = await preparar([
      guardado({ leido_en: "2026-12-22T16:00:00Z" }),
    ]).lista();
    expect(avisos[0]?.nuevo).toBe(false);
    expect(hasta).toBeNull();
  });

  it("uno que no se entiende no tumba la lista", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { avisos } = await preparar([guardado({ tipo: "otro" }), guardado({ id: "b" })]).lista();
    expect(avisos.map((a) => a.id)).toEqual(["b"]);
    expect(error).toHaveBeenCalledWith("aviso_sin_texto", "otro");
    error.mockRestore();
  });
});
