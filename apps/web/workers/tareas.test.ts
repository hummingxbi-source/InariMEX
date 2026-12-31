import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tareas = vi.hoisted(() => ({
  tareaAdministradores: vi.fn(),
  tareaCorreos: vi.fn(),
  tareaLimpieza: vi.fn(),
  tareaLista69b: vi.fn(),
  tareaVacantes: vi.fn(),
  terminoTarea: vi.fn(),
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

    // Cada una avisa que terminó, con el nombre que le puso la migración (D-174).
    const sql = readFileSync(
      new URL(
        "../../../supabase/migrations/20261228160000_tareas_programadas.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const registradas = [...sql.matchAll(/^ {2}\('([^']+)', '[^']+'\)[,;]$/gm)].map((m) => m[1]);
    const terminadas = tareas.terminoTarea.mock.calls.map(([, nombre]) => nombre);
    expect(terminadas.toSorted()).toEqual(registradas.toSorted());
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
    expect(tareas.terminoTarea).not.toHaveBeenCalled();
    expect(nombreDeTarea("0 13 * * *")).toBe("vacantes");
  });
});
