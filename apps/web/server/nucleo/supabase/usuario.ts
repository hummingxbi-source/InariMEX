import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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

/**
 * Cliente sin usuario para hablar con Supabase Auth: entrar, registrarse, renovar y recuperar
 * contraseña. No sirve para leer tablas (anon no tiene permisos).
 */
export function clienteDeAuth(env: object): SupabaseClient {
  const entorno = leerEntorno(env);
  return createClient(entorno.SUPABASE_URL, entorno.SUPABASE_LLAVE_PUBLICA, opcionesSinEstado);
}
