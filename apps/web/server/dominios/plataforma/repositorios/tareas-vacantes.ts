import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Tarea diaria de vacantes. Usa la llave de servicio porque corre sin sesión, y solo llama a una
 * función de la base. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export async function correrTareasDeVacantes(env: object): Promise<unknown> {
  const { data, error } = await clienteDeServicio(env).rpc("tareas_diarias_de_vacantes");
  if (error) throw new Error(`Falló tareas_diarias_de_vacantes: ${error.code}`);
  return data;
}
