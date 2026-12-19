import { z } from "zod";

/**
 * Variables y secretos del Worker, validados al primer uso. Los secretos van en `.dev.vars` (local)
 * o en `wrangler secret put` (staging y producción); nunca en el repo.
 */
const esquemaEntorno = z.object({
  AMBIENTE: z.enum(["local", "staging", "produccion"]),
  SUPABASE_URL: z.url(),
  SUPABASE_LLAVE_PUBLICA: z.string().min(20),
  SUPABASE_LLAVE_SERVICIO: z.string().min(20),
  /** 32 bytes aleatorios en base64: `openssl rand -base64 32`. Cifra la cookie de sesión. */
  SESION_SECRETO: z.string().refine((valor) => {
    try {
      return atob(valor).length === 32;
    } catch {
      return false;
    }
  }, "Debe ser de 32 bytes en base64"),
  /** Llave pública de Turnstile (va al navegador). */
  TURNSTILE_LLAVE_SITIO: z.string().min(10),
  TURNSTILE_SECRETO: z.string().min(10),
});

export type Entorno = z.infer<typeof esquemaEntorno>;

const validados = new WeakMap<object, Entorno>();

export function leerEntorno(env: object): Entorno {
  const previo = validados.get(env);
  if (previo) return previo;

  const resultado = esquemaEntorno.safeParse(env);
  if (!resultado.success) {
    // Solo los nombres de las variables con problema; nunca sus valores.
    const faltan = resultado.error.issues.map((problema) => problema.path.join(".")).join(", ");
    throw new Error(`Configuración del Worker incompleta o inválida: ${faltan}`);
  }
  validados.set(env, resultado.data);
  return resultado.data;
}
