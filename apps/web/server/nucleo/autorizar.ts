import { NoAutenticado, Prohibido } from "./errores";
import type { Rol, Sesion } from "./sesion/sesion";

/**
 * Autorización centralizada (ADR-013). Toda ruta que toca datos llama a `autorizar` antes del
 * servicio. Cada dominio define sus reglas en su `permisos.ts` con `definirRegla`; la base de
 * datos repite la protección con RLS.
 */
export type Usuario = {
  id: string;
  rol: Rol;
  /** "aal2" si la sesión pasó por segundo factor. */
  aal: "aal1" | "aal2";
};

export type Regla<R> = {
  nombre: string;
  permite: (usuario: Usuario, recurso: R) => boolean;
};

export function definirRegla<R = undefined>(
  nombre: string,
  permite: (usuario: Usuario, recurso: R) => boolean,
): Regla<R> {
  return { nombre, permite };
}

/**
 * Devuelve el usuario si la regla lo permite. Sin sesión lanza NoAutenticado (401); si la regla
 * dice que no, Prohibido (403). El usuario sale siempre de la sesión, nunca del navegador.
 */
export function autorizar<R>(
  sesion: Sesion | null,
  regla: Regla<R>,
  ...recurso: undefined extends R ? [recurso?: R] : [recurso: R]
): Usuario {
  if (!sesion) throw new NoAutenticado();
  const usuario: Usuario = { id: sesion.usuarioId, rol: sesion.rol, aal: sesion.aal };

  let permitido = false;
  try {
    permitido = regla.permite(usuario, recurso[0] as R);
  } catch {
    permitido = false;
  }

  if (!permitido) {
    // Sin datos personales: solo la regla y el rol (RNF-38).
    console.warn("permiso_negado", { regla: regla.nombre, rol: usuario.rol });
    throw new Prohibido();
  }
  return usuario;
}

/** Reglas que comparten todas las partes. */
export const reglasBase = {
  conSesion: definirRegla("base.con_sesion", () => true),
  esCandidato: definirRegla("base.es_candidato", (u) => u.rol === "candidato"),
  esEmpresa: definirRegla("base.es_empresa", (u) => u.rol === "empresa"),
  /** Un administrador solo actúa como tal con segundo factor (ARQUITECTURA 9.1). */
  esAdmin: definirRegla("base.es_admin", (u) => u.rol === "admin" && u.aal === "aal2"),
};
