import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Avisa de las pruebas gratis por terminar (NT-13). Usa la llave de servicio porque corre sin sesión,
 * y solo llama a una función de la base. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export async function avisarFinDePrueba(env: object): Promise<number> {
  const { data, error } = await clienteDeServicio(env).rpc("avisar_fin_de_prueba");
  if (error) throw new Error(`Falló avisar_fin_de_prueba: ${error.code}`);
  return data as number;
}
