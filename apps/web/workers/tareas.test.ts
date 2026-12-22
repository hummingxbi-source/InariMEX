import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tareas = vi.hoisted(() => ({
  tareaCorreos: vi.fn(),
  tareaLimpieza: vi.fn(),
  tareaLista69b: vi.fn(),
  tareaVacantes: vi.fn(),
}));
vi.mock("../server/dominios/plataforma", () => tareas);

import { correrTarea } from "./tareas";

describe("correrTarea", () => {
  beforeEach(() => vi.clearAllMocks());

  it("tiene una tarea para cada horario de wrangler.jsonc", async () => {
    const texto = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
    const crons: string[] = JSON.parse(texto.match(/"crons": (\[.*?\])/)?.[1] ?? "[]");
    expect(crons).toHaveLength(4);
    for (const cron of crons) await correrTarea(cron, {} as Env);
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
});
