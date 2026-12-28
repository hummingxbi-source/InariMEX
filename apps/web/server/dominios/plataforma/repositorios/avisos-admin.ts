import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Avisa a los administradores de lo que llegó al panel (NT-46). Usa la llave de servicio porque corre
 * sin sesión, y solo llama a una función de la base. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export const avisarAdministradores = (env: object) => llamar(env, "avisar_administradores");

/** Recuerda lo que lleva más de 1 día hábil (D-156). Mismo permiso, por lo mismo. */
export const recordarAtrasos = (env: object) => llamar(env, "recordar_atrasos");

/** Avisa de lo que empezó a fallar en el servidor (D-151). Mismo permiso, por lo mismo. */
export const avisarFallas = (env: object) => llamar(env, "avisar_fallas");

async function llamar(
  env: object,
  funcion: "avisar_administradores" | "avisar_fallas" | "recordar_atrasos",
) {
  const { data, error } = await clienteDeServicio(env).rpc(funcion);
  if (error) throw new Error(`Falló ${funcion}: ${error.code}`);
  return data as number;
}
