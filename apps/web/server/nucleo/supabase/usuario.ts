import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { conexionActual } from "../conexion";
import { leerEntorno } from "../entorno";
import type { Sesion } from "../sesion/sesion";
import { opcionesSinEstado } from "./opciones";

/**
 * Cliente con el token del usuario: la base aplica RLS. Es el cliente por defecto (ARQUITECTURA 3.1).
 * Solo lo usan los repositorios.
 */
export function clienteDeUsuario(sesion: Sesion, env: object): SupabaseClient {
  const entorno = leerEntorno(env);
  return createClient(entorno.SUPABASE_URL, entorno.SUPABASE_LLAVE_PUBLICA, {
    ...opcionesSinEstado,
    global: { headers: { Authorization: `Bearer ${sesion.tokenAcceso}` } },
  });
}

/** Solo lo de acceso, y sin `admin`: este cliente puede llevar la llave de servicio. */
export type ClienteDeAuth = { auth: Omit<SupabaseClient["auth"], "admin"> };

/**
 * Cliente sin usuario para hablar con Supabase Auth: entrar, registrarse, renovar y recuperar
 * contraseña. No deja leer tablas ni archivos.
 *
 * Supabase limita los intentos por conexión y ve la del Worker, que es la misma para todos. Con
 * `Sb-Forwarded-For` cuenta la de cada persona, pero solo se lo cree a una llave secreta nueva
 * (D-176). Con otra llave, o en una tarea programada, va con la llave pública.
 */
export function clienteDeAuth(env: object): ClienteDeAuth {
  const entorno = leerEntorno(env);
  const conexion = conexionActual();
  const secreta = entorno.SUPABASE_LLAVE_SERVICIO.startsWith("sb_secret_");
  const cliente =
    conexion && secreta
      ? createClient(entorno.SUPABASE_URL, entorno.SUPABASE_LLAVE_SERVICIO, {
          ...opcionesSinEstado,
          global: { headers: { "Sb-Forwarded-For": conexion } },
        })
      : createClient(entorno.SUPABASE_URL, entorno.SUPABASE_LLAVE_PUBLICA, opcionesSinEstado);
  return { auth: cliente.auth };
}
