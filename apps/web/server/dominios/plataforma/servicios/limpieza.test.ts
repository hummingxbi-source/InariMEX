import { describe, expect, it, vi } from "vitest";
import type { ArchivoPorLimpiar } from "../repositorios/limpieza";
import { limpiarDatos } from "./limpieza";

const archivo = (bucket: string, ruta: string): ArchivoPorLimpiar => ({ bucket, ruta });

/** Un almacén de mentira: lo que se quita deja de aparecer, salvo en los buckets que fallan. */
function preparar(inicial: ArchivoPorLimpiar[], conFalla: string[] = [], porTanda = 2) {
  let quedan = inicial;
  const pasos: string[] = [];
  const repo = {
    porLimpiar: vi.fn(async () => quedan.slice(0, porTanda)),
    quitar: vi.fn(async (bucket: string, rutas: string[]) => {
      if (conFalla.includes(bucket)) throw new Error("almacén");
      pasos.push(...rutas);
      quedan = quedan.filter((a) => a.bucket !== bucket || !rutas.includes(a.ruta));
      return rutas.length;
    }),
    terminar: vi.fn(async () => {
      pasos.push("empresas");
      return { empresas: 1, fallidas: 0 };
    }),
  };
  return { repo, pasos };
}

describe("limpiarDatos", () => {
  it("borra por tandas todos los archivos, y después las empresas", async () => {
    const { repo, pasos } = preparar([archivo("a", "1"), archivo("b", "2"), archivo("a", "3")]);
    expect(await limpiarDatos(repo)).toEqual({
      archivos: 3,
      empresas: 1,
      fallidas: 0,
      completa: true,
    });
    expect(pasos).toEqual(["1", "2", "3", "empresas"]);
    expect(repo.terminar).toHaveBeenCalledWith(3);
  });

  it("si un almacén falla, sigue con lo demás y no se queda dando vueltas", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { repo, pasos } = preparar([archivo("a", "1"), archivo("b", "2")], ["a"]);
    expect(await limpiarDatos(repo)).toMatchObject({ archivos: 1, completa: false });
    expect(pasos).toEqual(["2", "empresas"]);
    expect(repo.porLimpiar).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });

  it("tiene un tope por corrida", async () => {
    const muchos = Array.from({ length: 100 }, (_, i) => archivo("a", String(i)));
    const { repo } = preparar(muchos);
    expect(await limpiarDatos(repo)).toMatchObject({ archivos: 40, completa: false });
  });
});
