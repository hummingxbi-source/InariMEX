import { describe, expect, it } from "vitest";
import type { EstadisticasVacante } from "../tipos";
import {
  crearServicioEstadisticas,
  describirTasaDeRespuesta,
  describirTiempoRespuesta,
} from "./estadisticas";

describe("describirTiempoRespuesta (EMPRESA-CIERRE 4.5)", () => {
  it("sin respuestas todavía, lo dice en vez de un número", () => {
    expect(describirTiempoRespuesta(null)).toBe("Aún no respondes ninguna");
  });

  it("menos de una hora se redondea a 'menos de 1 hora'", () => {
    expect(describirTiempoRespuesta(0)).toBe("En promedio, menos de 1 hora");
    expect(describirTiempoRespuesta(59)).toBe("En promedio, menos de 1 hora");
  });

  it("de una hora en adelante lo dice en horas, en singular y plural", () => {
    expect(describirTiempoRespuesta(60)).toBe("En promedio, 1 hora");
    expect(describirTiempoRespuesta(200)).toBe("En promedio, 3 horas");
  });

  it("de un día en adelante lo dice en días", () => {
    expect(describirTiempoRespuesta(60 * 24)).toBe("En promedio, 1 día");
    expect(describirTiempoRespuesta(60 * 24 * 2)).toBe("En promedio, 2 días");
  });
});

describe("describirTasaDeRespuesta (insignia tipo Indeed, EMPRESA-CIERRE 4.5)", () => {
  it("con muy pocas postulaciones no mide todavía", () => {
    const d = describirTasaDeRespuesta({ total: 3, respondidas: 3, porcentaje: 100 });
    expect(d.suficiente).toBe(false);
    expect(d.respondeMayoria).toBe(false);
  });

  it("con más del 51% responde a la mayoría", () => {
    const d = describirTasaDeRespuesta({ total: 10, respondidas: 6, porcentaje: 60 });
    expect(d.suficiente).toBe(true);
    expect(d.respondeMayoria).toBe(true);
  });

  it("justo en el 51% cuenta como mayoría", () => {
    expect(describirTasaDeRespuesta({ total: 100, respondidas: 51, porcentaje: 51 }).respondeMayoria).toBe(
      true,
    );
  });

  it("por debajo del umbral anima a contestar más, con su porcentaje", () => {
    const d = describirTasaDeRespuesta({ total: 10, respondidas: 4, porcentaje: 40 });
    expect(d.respondeMayoria).toBe(false);
    expect(d.frase).toContain("40%");
  });
});

describe("servicio de estadísticas (permiso lo cuida la base)", () => {
  const stats: EstadisticasVacante = {
    vistas: 10,
    postulaciones: 3,
    cumplenDescarte: 2,
    tienePreguntas: true,
    porEtapa: {
      enviada: 1,
      vista: 1,
      en_revision: 0,
      entrevista: 1,
      contratado: 0,
      descartado: 0,
      retirada: 0,
    },
    minutosPrimeraRespuesta: 120,
    contratados: 0,
    plazas: 2,
  };

  it("devuelve null cuando no puedes ver la vacante (sin revelar el motivo)", async () => {
    const servicio = crearServicioEstadisticas({
      repo: {
        deVacante: async () => null,
        comparativoSucursales: async () => [],
        tasaDeRespuesta: async () => null,
      },
    });
    expect(await servicio.deVacante("v1")).toBeNull();
  });

  it("devuelve las estadísticas cuando sí puedes verla", async () => {
    const servicio = crearServicioEstadisticas({
      repo: {
        deVacante: async () => stats,
        comparativoSucursales: async () => [],
        tasaDeRespuesta: async () => null,
      },
    });
    expect(await servicio.deVacante("v1")).toEqual(stats);
  });
});
