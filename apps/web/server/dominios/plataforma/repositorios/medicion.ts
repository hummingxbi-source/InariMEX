import type { Sesion } from "../../../nucleo";
import { clienteDeServicio } from "../../../nucleo/supabase/servicio";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type Medida = { que: "LCP" | "INP" | "CLS"; valor: number };
export type Medicion = {
  /** La pantalla ("candidato/vacantes"), nunca la dirección: esa trae identificadores. */
  ruta: string;
  medidas: Medida[];
  error: { texto: string; donde: string | null } | null;
};

export type IntentoFallido = "contrasena" | "codigo" | "segundo_factor";

export type Salud = {
  /** `p75` es null si todavía no hay medidas. LCP e INP en milisegundos. */
  velocidad: { que: Medida["que"]; p75: number | null; cuantas: number }[];
  lentas: { ruta: string; p75: number; cuantas: number }[];
  errores: {
    ruta: string;
    texto: string;
    donde: string | null;
    cuantos: number;
    ultima_vez: string;
  }[];
  errores_servidor: { ruta: string; texto: string; cuantos: number; ultima_vez: string }[];
  /** `ultima_vez`: cuándo terminó bien. */
  tareas: { nombre: string; ultima_vez: string; atrasada: boolean }[];
  /** Intentos de entrar que fallaron: en 24 horas y en 7 días. */
  intentos: { tipo: IntentoFallido; dia: number; semana: number }[];
  correos: {
    atrasados: number;
    fallidos: { motivo: string; cuantos: number }[];
    bloqueados: number;
  };
};

/**
 * Usa la llave de servicio porque también se mide a quien no tiene cuenta. Solo llama a una función.
 * REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export async function anotarEnLaBase(env: object, { ruta, medidas, error }: Medicion) {
  const r = await clienteDeServicio(env).rpc("anotar_medicion", {
    p_ruta: ruta,
    p_medidas: medidas,
    p_texto: error?.texto ?? null,
    p_donde: error?.donde ?? null,
  });
  if (r.error) throw new Error(`Falló anotar_medicion: ${r.error.code}`);
}

/**
 * Usa la llave de servicio porque un error puede pasarle a quien no tiene cuenta, o a una tarea
 * programada. Solo llama a una función. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export async function anotarErrorDelServidor(env: object, donde: string, texto: string) {
  const r = await clienteDeServicio(env).rpc("anotar_error_servidor", {
    p_ruta: donde,
    p_texto: texto,
  });
  if (r.error) throw new Error(`Falló anotar_error_servidor: ${r.error.code}`);
}

/**
 * Suma uno a los intentos de entrar que fallaron (D-173). Usa la llave de servicio porque quien está
 * entrando todavía no tiene sesión. No recibe ni guarda quién fue. REQUIERE APROBACIÓN DE C
 * (AGENTS.md, regla 4).
 */
export async function anotarIntentoFallido(env: object, tipo: IntentoFallido) {
  const r = await clienteDeServicio(env).rpc("anotar_intento_fallido", { p_tipo: tipo });
  if (r.error) throw new Error(`Falló anotar_intento_fallido: ${r.error.code}`);
}

/** Una tarea programada terminó bien (D-174). Corre sin sesión. REQUIERE APROBACIÓN DE C. */
export async function anotarTarea(env: object, nombre: string) {
  const r = await clienteDeServicio(env).rpc("anotar_tarea", { p_nombre: nombre });
  if (r.error) throw new Error(`Falló anotar_tarea: ${r.error.code}`);
}

/**
 * ¿Los correos salen? Lanza si la base no contesta. Lo pregunta un servicio de fuera, sin sesión, y
 * solo recibe sí o no. REQUIERE APROBACIÓN DE C.
 */
export async function correosCorriendo(env: object): Promise<boolean> {
  const { data, error } = await clienteDeServicio(env).rpc("correos_corriendo");
  if (error) throw new Error(`Falló correos_corriendo: ${error.code}`);
  return data === true;
}

/** Con el token del administrador: la base exige su segundo factor. */
export async function leerSalud(sesion: Sesion, env: object): Promise<Salud> {
  const { data, error } = await clienteDeUsuario(sesion, env).rpc("salud_admin");
  if (error) fallo("salud_admin", error);
  return data as Salud;
}
