import { describe, expect, it, vi } from "vitest";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioPrivacidad } from "../repositorios/privacidad";
import { crearServicioPrivacidad } from "./privacidad";

const con = (repo: Partial<RepositorioPrivacidad>) =>
  crearServicioPrivacidad({ repo: repo as RepositorioPrivacidad });

describe("quién ve mi CV", () => {
  it("no busca con menos de 2 letras", async () => {
    const buscarEmpresas = vi.fn(async () => []);
    const servicio = con({ buscarEmpresas });
    expect(await servicio.buscarEmpresas("")).toBeNull();
    expect(await servicio.buscarEmpresas("h")).toBeNull();
    expect(buscarEmpresas).not.toHaveBeenCalled();
    expect(await servicio.buscarEmpresas("ho")).toEqual([]);
  });

  it("ocultar: hecho, empresa que no existe y tope de 30", async () => {
    await expect(con({ ocultarA: async () => "hecho" }).ocultarA("o1")).resolves.toBeUndefined();
    await expect(con({ ocultarA: async () => "no_existe" }).ocultarA("o1")).rejects.toThrow(
      NoEncontrado,
    );
    await expect(con({ ocultarA: async () => "demasiadas" }).ocultarA("o1")).rejects.toThrow(
      EntradaInvalida,
    );
  });
});
