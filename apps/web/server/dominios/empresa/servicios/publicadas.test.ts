import { describe, expect, it } from "vitest";
import { repoVacantesFalso, vacanteDe } from "./apoyo-pruebas";
import { aVacanteParaCandidato, crearServicioVacantesPublicadas } from "./publicadas";

describe("vacantes para el candidato (salida por rol)", () => {
  it("oculta la dirección si la empresa eligió mostrar solo el municipio", () => {
    const v = aVacanteParaCandidato({
      ...vacanteDe({ direccion: "Calle Ficticia 123", mostrarDireccion: false }),
      empresaNombre: "Clínica Ficticia",
    });
    expect(v.direccion).toBeNull();
    expect(v).not.toHaveProperty("estado");
    expect(v).not.toHaveProperty("empresaId");
  });

  it("muestra la dirección si la empresa lo pidió", () => {
    const v = aVacanteParaCandidato({
      ...vacanteDe({ direccion: "Calle Ficticia 123", mostrarDireccion: true }),
      empresaNombre: "Clínica Ficticia",
    });
    expect(v.direccion).toBe("Calle Ficticia 123");
  });

  it("limita la lista a 100", async () => {
    const { repo, llamadas } = repoVacantesFalso([vacanteDe({ estado: "publicada" })]);
    const lista = await crearServicioVacantesPublicadas({ repo }).listar(1000);
    expect(lista).toHaveLength(1);
    expect(llamadas).toEqual(["publicadas:100"]);
  });
});
