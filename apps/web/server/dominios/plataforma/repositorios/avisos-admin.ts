import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Avisa a los administradores de lo que llegó al panel (NT-46). Usa la llave de servicio porque corre
 * sin sesión, y solo llama a una función de la base. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export async function avisarAdministradores(env: object): Promise<number> {
  const { data, error } = await clienteDeServicio(env).rpc("avisar_administradores");
  if (error) throw new Error(`Falló avisar_administradores: ${error.code}`);
  return data as number;
}
