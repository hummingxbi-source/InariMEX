import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tareas = vi.hoisted(() => ({
  tareaAdministradores: vi.fn(),
  tareaCorreos: vi.fn(),
  tareaLimpieza: vi.fn(),
  tareaLista69b: vi.fn(),
  tareaVacantes: vi.fn(),
}));
vi.mock("../server/dominios/plataforma", () => tareas);

import { correrTarea, nombreDeTarea } from "./tareas";

describe("correrTarea", () => {
  beforeEach(() => vi.clearAllMocks());

  it("tiene una tarea para cada horario de wrangler.jsonc", async () => {
    const texto = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
    const crons: string[] = JSON.parse(texto.match(/"crons": (\[.*?\])/)?.[1] ?? "[]");
    expect(crons).toHaveLength(5);
    for (const cron of crons) await correrTarea(cron, {} as Env);
    expect(tareas.tareaAdministradores).toHaveBeenCalledTimes(1);
    expect(tareas.tareaCorreos).toHaveBeenCalledTimes(1);
    expect(tareas.tareaVacantes).toHaveBeenCalledTimes(1);
    expect(tareas.tareaLista69b).toHaveBeenCalledTimes(1);
    expect(tareas.tareaLimpieza).toHaveBeenCalledTimes(1);
  });

  it("un horario desconocido queda en el registro", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    await correrTarea("5 5 5 5 5", {} as Env);
    expect(registro).toHaveBeenCalledWith("tarea_desconocida", { cron: "5 5 5 5 5" });
  });

  it("una tarea que falla queda en el registro y Cloudflare la marca como fallida", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const falla = new Error("sin base");
    tareas.tareaVacantes.mockRejectedValueOnce(falla);
    await expect(correrTarea("0 13 * * *", {} as Env)).rejects.toBe(falla);
    expect(registro).toHaveBeenCalledWith("tarea_fallo", falla);
    expect(nombreDeTarea("0 13 * * *")).toBe("vacantes");
  });
});
