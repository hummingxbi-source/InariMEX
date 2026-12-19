import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { leerEntorno } from "../entorno";
import { opcionesSinEstado } from "./opciones";

/**
 * CUIDADO: este cliente usa la llave de servicio y se SALTA RLS.
 *
 * Solo para webhooks de pago, tareas programadas, alta de cuentas (fijar el rol en app_metadata)
 * y acciones de administrador ya autorizadas. Solo se importa desde server/nucleo y
 * server/dominios/plataforma (el CI lo revisa). Cada uso nuevo necesita aprobación de C
 * y debe dejar registro en la bitácora.
 */
export function clienteDeServicio(env: object): SupabaseClient {
  const entorno = leerEntorno(env);
  return createClient(entorno.SUPABASE_URL, entorno.SUPABASE_LLAVE_SERVICIO, opcionesSinEstado);
}
