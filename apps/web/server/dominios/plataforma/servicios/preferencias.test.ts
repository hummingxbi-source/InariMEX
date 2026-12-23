import { describe, expect, it, vi } from "vitest";
import { EntradaInvalida, NoAutenticado } from "../../../nucleo";
import type { Preferencia } from "../repositorios/preferencias";
import { crearServicioPreferencias } from "./preferencias";

function preparar(mia: Preferencia | null) {
  const guardar = vi.fn(async () => {});
  return { guardar, servicio: crearServicioPreferencias({ mia: async () => mia, guardar }) };
}

describe("preferencias de avisos", () => {
  it("guarda en la categoría de la cuenta", async () => {
    const { guardar, servicio } = preparar({ categoria: "postulantes", frecuencia: "siempre" });
    await servicio.guardar("diario");
    expect(guardar).toHaveBeenCalledWith({ categoria: "postulantes", frecuencia: "diario" });
  });

  it("el resumen diario es solo para empresas", async () => {
    const { guardar, servicio } = preparar({ categoria: "postulaciones", frecuencia: "siempre" });
    await expect(servicio.guardar("diario")).rejects.toBeInstanceOf(EntradaInvalida);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("si la cuenta ya no existe, pide entrar otra vez", async () => {
    await expect(preparar(null).servicio.mia()).rejects.toBeInstanceOf(NoAutenticado);
  });
});
