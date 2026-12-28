import { describe, expect, it, vi } from "vitest";
import { EntradaInvalida, NoAutenticado } from "../../../nucleo";
import type { Preferencia } from "../repositorios/preferencias";
import { crearServicioPreferencias } from "./preferencias";

function preparar(...categorias: Preferencia["categoria"][]) {
  const guardar = vi.fn(async (_: Preferencia) => {});
  const mias = async () =>
    categorias.map((categoria) => ({ categoria, frecuencia: "siempre" }) as const);
  return { guardar, servicio: crearServicioPreferencias({ mias, guardar }) };
}

describe("preferencias de avisos", () => {
  it("guarda cada categoría de la cuenta", async () => {
    const { guardar, servicio } = preparar("postulaciones", "vacantes");
    await servicio.guardar({ postulaciones: "siempre", vacantes: "nunca" });
    expect(guardar.mock.calls).toEqual([
      [{ categoria: "postulaciones", frecuencia: "siempre" }],
      [{ categoria: "vacantes", frecuencia: "nunca" }],
    ]);
  });

  it("ignora las de otro tipo de cuenta", async () => {
    const { guardar, servicio } = preparar("postulantes");
    await servicio.guardar({ postulantes: "diario", administracion: "nunca" });
    expect(guardar.mock.calls).toEqual([[{ categoria: "postulantes", frecuencia: "diario" }]]);
  });

  it.each([
    ["el resumen diario es solo para empresas", { postulaciones: "siempre", vacantes: "diario" }],
    ["si falta una, no guarda ninguna", { postulaciones: "nunca" }],
  ] as const)("%s", async (_, elegidas) => {
    const { guardar, servicio } = preparar("postulaciones", "vacantes");
    await expect(servicio.guardar(elegidas)).rejects.toBeInstanceOf(EntradaInvalida);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("si la cuenta ya no existe, pide entrar otra vez", async () => {
    await expect(preparar().servicio.mias()).rejects.toBeInstanceOf(NoAutenticado);
  });
});
