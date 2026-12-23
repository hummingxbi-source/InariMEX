import type { FiltrosBitacora } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Rol, Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

const POR_PAGINA = 50;

export type RenglonBitacora = {
  id: number;
  fecha: string;
  accion: string;
  /** Lo que se puede mostrar del detalle; lo demás no sale de aquí. */
  detalle: Record<string, string | number | boolean>;
  /** null: lo hizo sola la app. `nombre` null: la cuenta ya se borró. */
  actor: { rol: Rol | null; nombre: string | null } | null;
  recursoTipo: string | null;
  /** null: no aplica, ya se borró, o es la cuenta de quien lo hizo. */
  recurso: string | null;
  empresaId: string | null;
  cuentaId: string | null;
};

export type PaginaBitacora = { renglones: RenglonBitacora[]; siguiente: number | null };

const CLAVES = [
  "motivo",
  "estado",
  "resultado",
  "aprobado",
  "de",
  "a",
  "rol",
  "documento",
  "lista",
] as const;
const CANTIDADES = ["cuentas", "borrados", "registros", "sin_abrir"] as const;

/** Con el token del administrador: la base exige su segundo factor. No usa la llave de servicio. */
export function crearRepositorioBitacora(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async consultar(
      filtros: Omit<FiltrosBitacora, "tema">,
      acciones: string[] | null,
    ): Promise<PaginaBitacora> {
      const { data, error } = await cliente.rpc("consultar_bitacora", {
        p_acciones: acciones,
        p_quien: filtros.quien ?? null,
        p_desde: filtros.desde ?? null,
        p_hasta: filtros.hasta ?? null,
        p_sobre: filtros.sobre ?? null,
        p_antes: filtros.antes ?? null,
      });
      if (error) fallo("consultar_bitacora", error);
      // biome-ignore lint/suspicious/noExplicitAny: la base no genera tipos en este repo
      const filas = (data ?? []) as any[];
      const renglones = filas.slice(0, POR_PAGINA).map(
        (f): RenglonBitacora => ({
          id: f.id,
          fecha: f.fecha,
          accion: f.accion,
          detalle: Object.fromEntries(
            [...CLAVES, ...CANTIDADES]
              .filter((clave) => ["string", "number", "boolean"].includes(typeof f.detalle[clave]))
              .map((clave) => [clave, f.detalle[clave]]),
          ),
          actor: f.con_actor ? { rol: f.actor_rol, nombre: f.actor } : null,
          recursoTipo: f.recurso_tipo,
          recurso: f.recurso,
          empresaId: f.empresa_id,
          cuentaId: f.cuenta_id,
        }),
      );
      const ultimo = renglones.at(-1);
      return { renglones, siguiente: filas.length > POR_PAGINA && ultimo ? ultimo.id : null };
    },
  };
}
