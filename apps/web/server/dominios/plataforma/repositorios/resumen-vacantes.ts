import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Resumen diario de vacantes (NT-07). Usa la llave de servicio porque corre sin sesión, y solo llama
 * a una función de la base. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export async function resumirVacantes(env: object): Promise<number> {
  const { data, error } = await clienteDeServicio(env).rpc("resumir_vacantes");
  if (error) throw new Error(`Falló resumir_vacantes: ${error.code}`);
  return data as number;
}
