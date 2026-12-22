import { tareaCorreos, tareaLimpieza, tareaVacantes } from "../server/dominios/plataforma";

/** Tareas programadas (ARQUITECTURA 7). Los horarios están en `triggers` de wrangler.jsonc. */
export async function correrTarea(cron: string, env: Env): Promise<void> {
  if (cron === "* * * * *") return tareaCorreos(env);
  if (cron === "0 13 * * *") return tareaVacantes(env);
  if (cron === "0 9 * * *") return tareaLimpieza(env);
  console.error("tarea_desconocida", { cron });
}
