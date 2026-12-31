import {
  tareaAdministradores,
  tareaCorreos,
  tareaLimpieza,
  tareaLista69b,
  tareaVacantes,
  terminoTarea,
} from "../server/dominios/plataforma";

type Tarea = { nombre: string; correr: (env: Env) => Promise<void> };

/** Tareas programadas (ARQUITECTURA 7). Los horarios están en `triggers` de wrangler.jsonc. */
const TAREAS: Record<string, Tarea> = {
  "* * * * *": { nombre: "correos", correr: tareaCorreos },
  "0 13 * * *": { nombre: "vacantes", correr: tareaVacantes },
  "0 9 * * *": { nombre: "limpieza", correr: tareaLimpieza },
  "0 10 * * MON": { nombre: "lista 69-B", correr: tareaLista69b },
  "0 0-2,14-23 * * *": { nombre: "administradores", correr: tareaAdministradores },
};

export const nombreDeTarea = (cron: string) => TAREAS[cron]?.nombre ?? "desconocida";

export async function correrTarea(cron: string, env: Env): Promise<void> {
  const tarea = TAREAS[cron];
  if (!tarea) {
    console.error("tarea_desconocida", { cron });
    return;
  }
  try {
    await tarea.correr(env);
  } catch (error) {
    // Se registra para verla en /admin/salud, y se lanza para que Cloudflare la marque como fallida.
    console.error("tarea_fallo", error);
    throw error;
  }
  await terminoTarea(env, tarea.nombre);
}
